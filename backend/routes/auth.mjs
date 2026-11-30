// Google sign-in per backend-contract.md. Sign-in stays off until the owner
// sets GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET via `wrangler secret put`:
// until then every auth route answers 503 {"error":"google_not_connected"}
// rather than pretending to work. A failed Google call is reported as 502
// with the upstream status and Google's own error code, never a throw.
import { jsonResponse, errorResponse } from "../http.mjs";
import {
  OAUTH_STATE_COOKIE_NAME,
  createSession,
  destroySession,
  getSession,
  googleConnected,
  oauthStateClearCookie,
  oauthStateSetCookie,
  readCookie,
  sessionClearCookie,
  sessionSetCookie,
} from "../sessions.mjs";

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo";

export async function authGoogleStart(request, env) {
  if (!googleConnected(env)) return errorResponse(503, "google_not_connected");
  const url = new URL(request.url);
  const state = crypto.randomUUID().replace(/-/g, "");
  const authorizeUrl = new URL(GOOGLE_AUTH_URL);
  authorizeUrl.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorizeUrl.searchParams.set("redirect_uri", `${url.origin}/api/auth/google/callback`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("scope", "openid email profile");
  authorizeUrl.searchParams.set("state", state);
  return new Response(null, {
    status: 302,
    headers: {
      Location: authorizeUrl.toString(),
      "Set-Cookie": oauthStateSetCookie(state),
      "Cache-Control": "no-store",
    },
  });
}

export async function authGoogleCallback(request, env) {
  if (!googleConnected(env)) return errorResponse(503, "google_not_connected");
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== readCookie(request, OAUTH_STATE_COOKIE_NAME)) {
    return errorResponse(400, "oauth_state_invalid");
  }
  // Google's token endpoint takes form-encoded fields and answers failures
  // with its own {error: ...} body: relay that as a stable 502, never throw.
  const tokenResponse = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${url.origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  const tokens = await tokenResponse.json().catch(() => null);
  if (!tokenResponse.ok || !tokens?.access_token) {
    return jsonResponse(
      {
        error: "google_token_exchange_failed",
        upstream_status: tokenResponse.status,
        upstream_code: tokens?.error ?? null,
      },
      502
    );
  }
  const userinfoResponse = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!userinfoResponse.ok) {
    return jsonResponse({ error: "google_userinfo_failed", upstream_status: userinfoResponse.status }, 502);
  }
  const profile = await userinfoResponse.json().catch(() => null);
  if (!profile?.sub) return errorResponse(502, "google_profile_invalid");
  if (!env.DB) return errorResponse(503, "db_not_connected");
  await env.DB
    .prepare(
      `INSERT INTO shipsite_users (sub, email, name, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?4)
       ON CONFLICT(sub) DO UPDATE SET
         email = excluded.email,
         name = excluded.name,
         updated_at = excluded.updated_at`
    )
    .bind(profile.sub, profile.email ?? null, profile.name ?? null, new Date().toISOString())
    .run();
  const session = await createSession(env, profile.sub, profile.email);
  const headers = new Headers({ Location: "/", "Cache-Control": "no-store" });
  headers.append("Set-Cookie", sessionSetCookie(session.token, session.expiresAt));
  headers.append("Set-Cookie", oauthStateClearCookie());
  return new Response(null, { status: 302, headers });
}

export async function authMe(request, env) {
  // Contract degraded-mode answer: signed out — including while the owner's
  // Google keys or D1 are still absent — /api/auth/me answers
  // 200 {"user":null}, never 503 and never a thrown error.
  const session = await getSession(env, request);
  return jsonResponse({ user: session ? { sub: session.sub, email: session.email } : null });
}

export async function authLogout(request, env) {
  await destroySession(env, request);
  return jsonResponse({ ok: true }, 200, { "Set-Cookie": sessionClearCookie() });
}
