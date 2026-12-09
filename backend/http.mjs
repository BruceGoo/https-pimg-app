// Shared HTTP helpers for the site's backend routes. Every API answer is
// JSON with no caching, so a cached success can never hide a later failure,
// and every refusal carries a stable machine-readable error code.
export function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

export function errorResponse(status, code, message) {
  return jsonResponse(message ? { error: code, message } : { error: code }, status);
}

// A missing or malformed body is a validation refusal: it answers 400 JSON
// and never throws out of the route handler.
export async function readJsonObjectBody(request) {
  let raw;
  try {
    raw = await request.text();
  } catch {
    return { ok: false, response: errorResponse(400, "body_unreadable") };
  }
  if (!raw) return { ok: false, response: errorResponse(400, "body_required") };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, response: errorResponse(400, "body_not_json") };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, response: errorResponse(400, "body_not_object") };
  }
  return { ok: true, value: parsed };
}

export function randomHex(byteLength) {
  const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function clientIp(request) {
  return request.headers.get("CF-Connecting-IP") ?? "unknown";
}
