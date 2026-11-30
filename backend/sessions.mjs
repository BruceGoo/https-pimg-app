// Sessions live only in D1: the cookie carries the raw token, the row stores
// its SHA-256 hex, so a leaked database dump cannot be replayed as cookies.
// Cookies are always HttpOnly + Secure + SameSite=Lax.
import { randomHex } from "./http.mjs";

const SESSION_COOKIE_NAME = "shipsite_session";
export const OAUTH_STATE_COOKIE_NAME = "shipsite_oauth_state";
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

async function sha256Hex(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function googleConnected(env) {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function readCookie(request, name) {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name && rest.length > 0) return rest.join("=");
  }
  return null;
}

function cookieAttributes(expiresUtc) {
  return `Path=/; HttpOnly; Secure; SameSite=Lax${expiresUtc ? `; Expires=${expiresUtc}` : ""}`;
}

export async function createSession(env, userSub, userEmail) {
  const token = randomHex(32);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await env.DB.prepare(
    "INSERT INTO shipsite_sessions (token_hash, user_sub, user_email, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)"
  )
    .bind(await sha256Hex(token), userSub, userEmail ?? null, now.toISOString(), expiresAt.toISOString())
    .run();
  return { token, expiresAt: expiresAt.toUTCString() };
}

export function sessionSetCookie(token, expiresUtc) {
  return `${SESSION_COOKIE_NAME}=${token}; ${cookieAttributes(expiresUtc)}`;
}

export function sessionClearCookie() {
  return `${SESSION_COOKIE_NAME}=; ${cookieAttributes()}; Max-Age=0`;
}

export function oauthStateSetCookie(state) {
  const expiresUtc = new Date(Date.now() + 10 * 60 * 1000).toUTCString();
  return `${OAUTH_STATE_COOKIE_NAME}=${state}; ${cookieAttributes(expiresUtc)}`;
}

export function oauthStateClearCookie() {
  return `${OAUTH_STATE_COOKIE_NAME}=; ${cookieAttributes()}; Max-Age=0`;
}

export async function getSession(env, request) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!token || !env.DB) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB
    .prepare("SELECT user_sub, user_email, expires_at FROM shipsite_sessions WHERE token_hash = ?1")
    .bind(tokenHash)
    .first();
  if (!row) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(tokenHash).run();
    return null;
  }
  return { sub: row.user_sub, email: row.user_email };
}

export async function destroySession(env, request) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (token && env.DB) {
    await env.DB.prepare("DELETE FROM shipsite_sessions WHERE token_hash = ?1").bind(await sha256Hex(token)).run();
  }
}
