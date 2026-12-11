// The site's own API surface (backend-contract.md). The platform worker
// (worker.mjs) dispatches every /api request here before touching the asset
// layer, so a declared route can never fall through to the 404 page.
// Guarantees:
// - a refused request is a 400/422 JSON answer, never a thrown error;
// - a failed upstream call is a 502 carrying its status and error code;
// - an unexpected handler bug still answers 500 {"error":"handler_error"}
//   instead of an HTML error page.
import { errorResponse } from "./http.mjs";
import { authGoogleStart, authGoogleCallback, authMe, authLogout } from "./routes/auth.mjs";
import { payPlan, payCheckout, paySubscription, payWebhook, payPortal } from "./routes/pay.mjs";
import { siteContact, siteEvents, siteEventsStats } from "./routes/site.mjs";

const API_PREFIX = "/api/";

const GET_ROUTES = {
  "/health": () => Response.json({ ok: true, contract: "shipsite.backend-manifest.v1" }),
  "/auth/google/start": authGoogleStart,
  "/auth/google/callback": authGoogleCallback,
  "/auth/me": authMe,
  "/pay/plan": payPlan,
  "/pay/checkout": payCheckout,
  "/pay/subscription": paySubscription,
  "/pay/portal": payPortal,
  "/_site/events": siteEventsStats,
};

const POST_ROUTES = {
  "/auth/logout": authLogout,
  "/pay/checkout": payCheckout,
  "/pay/subscription": paySubscription,
  "/pay/webhook": payWebhook,
  "/pay/portal": payPortal,
  "/_site/contact": siteContact,
  "/_site/events": siteEvents,
};

function routeKey(pathname) {
  const key = pathname.slice(API_PREFIX.length - 1).replace(/\/+$/, "");
  return key === "" ? "/" : key;
}

async function dispatch(request, env, url) {
  const method = request.method === "HEAD" ? "GET" : request.method;
  if (method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { Allow: "GET, HEAD, POST, OPTIONS" } });
  }
  const handler = (method === "GET" ? GET_ROUTES : POST_ROUTES)[routeKey(url.pathname)];
  if (!handler) return errorResponse(404, "unknown_api_route");
  return handler(request, env);
}

export async function handleApiRequest(request, env) {
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  if (!url.pathname.startsWith(API_PREFIX)) return null;
  let response;
  try {
    response = await dispatch(request, env, url);
  } catch (error) {
    console.error(`api-handler-error: ${request.method} ${url.pathname}: ${error?.message ?? error}`);
    response = errorResponse(500, "handler_error");
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
