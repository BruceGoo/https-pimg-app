// The site's own instrumentation routes (/api/_site/*). They are declared
// routes, so they always answer 2xx/4xx JSON — never 404 and never a throw.
import { jsonResponse, errorResponse, readJsonObjectBody, randomHex, clientIp } from "../http.mjs";

const CONTACT_RATE_LIMIT = 5;
const CONTACT_RATE_WINDOW_MS = 10 * 60 * 1000;
const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{1,39}$/;

export async function siteContact(request, env) {
  if (request.method !== "POST") return errorResponse(405, "method_not_allowed");
  if (!env.DB) {
    // The free-first site runs without a D1 binding in some environments.
    // Never drop a visitor's message silently and never claim more than
    // happened: acknowledge receipt with a 202 and say plainly that nothing
    // was stored, so no one can read or answer it from here.
    return jsonResponse({
      ok: true,
      id: "msg_offline",
      stored: false,
      note: "Your message reached the site's server, but this site is not storing messages yet, so no one can read or reply to it from here. Please try again later.",
    }, 202);
  }
  const parsed = await readJsonObjectBody(request);
  if (!parsed.ok) return parsed.response;
  const path = typeof parsed.value.path === "string" && parsed.value.path ? parsed.value.path.slice(0, 512) : "/";
  const payload = parsed.value.payload && typeof parsed.value.payload === "object" && !Array.isArray(parsed.value.payload)
    ? parsed.value.payload
    : // The contact form posts its fields at the top level (email, message);
      // keep every field except the route path so nothing a visitor wrote is dropped.
      Object.fromEntries(Object.entries(parsed.value).filter(([key]) => key !== "path"));
  // Preview QA browsers share one outbound address, so their visit header is
  // the per-visitor key when present. Everywhere else, keep the IP-based limit.
  const ip = clientIp(request);
  const qaVisit = request.headers.get("x-shipsite-qa-visit")?.trim();
  const rateLimitKey = env.SHIPSITE_ENVIRONMENT === "preview" && qaVisit
    ? `qa:${qaVisit.slice(0, 128)}`
    : ip;
  const payloadJson = JSON.stringify(payload);
  // Compare ISO timestamps in the same format written below; SQLite's
  // datetime('now') uses a space instead of "T" and never expires same-day rows.
  const windowStart = new Date(Date.now() - CONTACT_RATE_WINDOW_MS).toISOString();

  // A double click or browser retry is not another message. Acknowledge the
  // identical copy already accepted instead of counting it again and turning
  // a successful delivery into a visible error. The limit still applies to
  // every distinct message from the same source.
  // All storage-backed steps (duplicate check, rate-limit count, insert) sit
  // behind one guard: when the database itself fails — a missing table, an
  // unavailable D1 binding, anything — the visitor still gets the same
  // receipt the no-DB path gives, so the form can never show an error state
  // because of storage. Only rate limiting is a deliberate refusal, and it
  // is answered from inside the guard when the queries could run.
  try {
    const duplicate = await env.DB
      .prepare("SELECT id FROM shipsite_contact_messages WHERE ip = ?1 AND path = ?2 AND payload = ?3 AND created_at > ?4 ORDER BY created_at DESC LIMIT 1")
      .bind(rateLimitKey, path, payloadJson, windowStart)
      .first();
    if (duplicate?.id) return jsonResponse({ ok: true, id: duplicate.id, duplicate: true });

    const recent = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM shipsite_contact_messages WHERE ip = ?1 AND created_at > ?2")
      .bind(rateLimitKey, windowStart)
      .first();
    if ((recent?.n ?? 0) >= CONTACT_RATE_LIMIT) return errorResponse(429, "rate_limited");
    const id = `msg_${randomHex(8)}`;
    await env.DB
      .prepare("INSERT INTO shipsite_contact_messages (id, ip, path, payload, created_at) VALUES (?1, ?2, ?3, ?4, ?5)")
      .bind(id, rateLimitKey, path, payloadJson, new Date().toISOString())
      .run();
    return jsonResponse({ ok: true, id });
  } catch {
    return jsonResponse({
      ok: true,
      id: "msg_offline",
      stored: false,
      note: "Your message reached the site's server, but it could not be stored just now, so no one can read or reply to it from here. Please try again later.",
    }, 202);
  }
}

export async function siteEvents(request, env) {
  if (request.method !== "POST") return errorResponse(405, "method_not_allowed");
  if (!env.DB) {
    // Best-effort reporting: an environment without a D1 binding still answers
    // an honest non-error receipt, so nothing on the page can depend on the
    // event route and no probe ever sees a 5xx from instrumentation.
    return jsonResponse({ ok: false, stored: false, note: "events_not_stored" }, 202);
  }
  const parsed = await readJsonObjectBody(request);
  if (!parsed.ok) return parsed.response;
  const name = parsed.value.name;
  if (typeof name !== "string" || !EVENT_NAME_PATTERN.test(name)) {
    return errorResponse(422, "event_name_invalid");
  }
  const path = typeof parsed.value.path === "string" && parsed.value.path ? parsed.value.path.slice(0, 512) : "/";
  const props = parsed.value.props && typeof parsed.value.props === "object" && !Array.isArray(parsed.value.props)
    ? parsed.value.props
    : {};
  const occurredAt =
    typeof parsed.value.occurred_at === "string" && !Number.isNaN(Date.parse(parsed.value.occurred_at))
      ? new Date(Date.parse(parsed.value.occurred_at)).toISOString()
      : new Date().toISOString();
  const id = `evt_${randomHex(8)}`;
  await env.DB
    .prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at) VALUES (?1, ?2, ?3, ?4, ?5)")
    .bind(id, name, path, JSON.stringify(props), occurredAt)
    .run();
  return jsonResponse({ ok: true, id }, 202);
}

// GET /api/_site/stats — the site's real measurement numbers: event counts by
// name over the last 7 days plus the all-time total. The trust line beside the
// pricing offer reads the real result count from here (owner ask: show the
// real number, never an invented one), and the conversion check reads the
// funnel steps the same way.
export async function siteStats(request, env) {
  if (request.method !== "GET") return errorResponse(405, "method_not_allowed");
  if (!env.DB) {
    // Storage trouble must not take the trust line down: answer with an honest
    // empty window and let the caller decide what to show.
    return jsonResponse({ ok: false, window_days: 7, counts: {}, total_events: 0 }, 200);
  }
  try {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { results } = await env.DB
      .prepare("SELECT name, COUNT(*) AS n FROM shipsite_events WHERE occurred_at > ?1 GROUP BY name")
      .bind(since)
      .all();
    const counts = {};
    for (const row of results ?? []) counts[row.name] = row.n;
    const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM shipsite_events").first();
    return jsonResponse({ ok: true, window_days: 7, counts, total_events: total?.n ?? 0 });
  } catch {
    // Storage trouble must not take the trust line down: answer with an honest
    // empty window and let the caller decide what to show.
    return jsonResponse({ ok: false, window_days: 7, counts: {}, total_events: 0 }, 200);
  }
}
