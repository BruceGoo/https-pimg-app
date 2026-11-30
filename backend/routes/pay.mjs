// Payments per backend-contract.md. Nothing here fakes success: while the
// payment platform is not connected (owner keys absent), checkout, portal and
// webhook answer 503 {"error":"payment_platform_not_connected"}, and a real
// upstream call that fails is a 502 with the upstream status and error code.
// Stripe is the assumed platform; connection requires all three owner keys.
// Image data never touches this server — composition runs in the browser —
// so the server owns only the plan catalog, the subscription rows and limits.
import { jsonResponse, errorResponse, randomHex } from "../http.mjs";
import { getSession } from "../sessions.mjs";

const PLANS = {
  free: { limits: { images_per_job: 4, max_long_edge_px: 4096 } },
  pro: { limits: { images_per_job: 30, max_long_edge_px: 12000 } },
};

const STRIPE_API = "https://api.stripe.com/v1";

function stripeConnected(env) {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PRO_PRICE_ID && env.STRIPE_WEBHOOK_SECRET);
}

function wantsHtml(request) {
  return (request.headers.get("Accept") ?? "").includes("text/html");
}

async function getSubscriptionRow(env, userSub) {
  return env.DB
    .prepare("SELECT plan_id, status, platform, current_period_end, updated_at FROM shipsite_subscriptions WHERE user_sub = ?1")
    .bind(userSub)
    .first();
}

function subscriptionActive(row) {
  if (!row) return false;
  if (row.status !== "active" && row.status !== "trialing") return false;
  return !row.current_period_end || Date.parse(row.current_period_end) > Date.now();
}

export async function payPlan(request, env) {
  const session = await getSession(env, request);
  let paidPlan = null;
  if (session && env.DB) {
    const row = await getSubscriptionRow(env, session.sub);
    if (subscriptionActive(row) && PLANS[row.plan_id]) paidPlan = row.plan_id;
  }
  const tier = paidPlan ?? "free";
  return jsonResponse({
    paid: paidPlan !== null,
    plan: paidPlan,
    limits: PLANS[tier].limits,
    used: { images: 0 },
    plans: Object.fromEntries(Object.entries(PLANS).map(([id, plan]) => [id, plan.limits])),
  });
}

async function createStripeSession(env, path, form, failureCode) {
  const url = new URL(path, "https://placeholder.invalid");
  void url;
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.url) {
    return {
      error: jsonResponse(
        {
          error: failureCode,
          upstream_status: response.status,
          upstream_code: payload?.error?.code ?? null,
        },
        502
      ),
    };
  }
  return { url: payload.url, id: payload.id ?? null };
}

export async function payCheckout(request, env) {
  if (!stripeConnected(env)) {
    return errorResponse(503, "payment_platform_not_connected", "Online payment is not connected yet — paid plans are coming soon.");
  }
  if (!env.DB) return errorResponse(503, "db_not_connected");
  const session = await getSession(env, request);
  if (!session) return errorResponse(401, "signed_out");
  const origin = new URL(request.url).origin;
  const result = await createStripeSession(
    env,
    "/checkout/sessions",
    new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": env.STRIPE_PRO_PRICE_ID,
      "line_items[0][quantity]": "1",
      success_url: `${origin}/pricing/?checkout=success`,
      cancel_url: `${origin}/pricing/?checkout=cancelled`,
      client_reference_id: session.sub,
      "metadata[user_sub]": session.sub,
      "metadata[plan_id]": "pro",
    }),
    "checkout_session_failed"
  );
  if (result.error) return result.error;
  if (wantsHtml(request)) {
    return new Response(null, { status: 302, headers: { Location: result.url, "Cache-Control": "no-store" } });
  }
  return jsonResponse({ checkout_url: result.url, session_id: result.id });
}

export async function paySubscription(request, env) {
  if (!env.DB) return errorResponse(503, "db_not_connected");
  const session = await getSession(env, request);
  if (!session) return errorResponse(401, "signed_out");
  const row = await getSubscriptionRow(env, session.sub);
  return jsonResponse({
    subscription: row
      ? {
          plan: PLANS[row.plan_id] ? row.plan_id : null,
          status: row.status,
          platform: row.platform,
          current_period_end: row.current_period_end,
          updated_at: row.updated_at,
        }
      : null,
  });
}

async function hmacSha256Hex(secret, message) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqualHex(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function parseStripeSignature(header) {
  const parts = {};
  for (const pair of header.split(",")) {
    const index = pair.indexOf("=");
    if (index > 0) parts[pair.slice(0, index).trim()] = pair.slice(index + 1).trim();
  }
  return parts;
}

async function upsertSubscription(env, subscription) {
  await env.DB.prepare(
    `INSERT INTO shipsite_subscriptions
       (user_sub, platform, platform_customer_id, platform_subscription_id, plan_id, status, current_period_end, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
     ON CONFLICT(user_sub) DO UPDATE SET
       platform = excluded.platform,
       platform_customer_id = excluded.platform_customer_id,
       platform_subscription_id = excluded.platform_subscription_id,
       plan_id = excluded.plan_id,
       status = excluded.status,
       current_period_end = excluded.current_period_end,
       updated_at = excluded.updated_at`
  )
    .bind(
      subscription.userSub,
      subscription.platform,
      subscription.platformCustomerId,
      subscription.platformSubscriptionId,
      subscription.planId,
      subscription.status,
      subscription.currentPeriodEnd,
      new Date().toISOString()
    )
    .run();
}

async function recordWebhookEvent(env, event, rawBody) {
  if (!env.DB) return;
  try {
    await env.DB
      .prepare(
        "INSERT INTO shipsite_webhook_events (id, platform, event_id, event_type, payload, received_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)"
      )
      .bind(`whk_${randomHex(8)}`, "stripe", event?.id ?? null, event?.type ?? null, rawBody, new Date().toISOString())
      .run();
  } catch (error) {
    // Receipt bookkeeping must never fail an authenticated webhook; the
    // subscription state machine below is the authoritative answer.
    console.warn(`webhook_event_record_failed: ${error?.message ?? error}`);
  }
}

async function applySubscriptionEvent(env, event) {
  if (!env.DB) return { ok: false, status: 503, code: "db_not_connected" };
  const type = event?.type ?? "";
  const object = event?.data?.object ?? null;
  if (!object) return { ok: true };
  if (type === "checkout.session.completed") {
    const userSub = object.client_reference_id ?? object.metadata?.user_sub ?? null;
    if (userSub && object.subscription) {
      await upsertSubscription(env, {
        userSub,
        platform: "stripe",
        platformCustomerId: object.customer ?? null,
        platformSubscriptionId: object.subscription,
        planId: PLANS[object.metadata?.plan_id] ? object.metadata.plan_id : "pro",
        status: "active",
        currentPeriodEnd: null,
      });
    }
    return { ok: true };
  }
  if (type === "customer.subscription.updated" || type === "customer.subscription.deleted") {
    const userSub = object.metadata?.user_sub ?? object.client_reference_id ?? null;
    if (!userSub) return { ok: true };
    const priceId = object.items?.data?.[0]?.price?.id ?? null;
    await upsertSubscription(env, {
      userSub,
      platform: "stripe",
      platformCustomerId: object.customer ?? null,
      platformSubscriptionId: object.id ?? null,
      planId: priceId === env.STRIPE_PRO_PRICE_ID ? "pro" : "free",
      status: object.status ?? (type === "customer.subscription.deleted" ? "canceled" : "active"),
      currentPeriodEnd: object.current_period_end ? new Date(object.current_period_end * 1000).toISOString() : null,
    });
    return { ok: true };
  }
  return { ok: true };
}

export async function payWebhook(request, env) {
  if (!env.STRIPE_WEBHOOK_SECRET) return errorResponse(503, "payment_platform_not_connected");
  const rawBody = await request.text().catch(() => null);
  if (rawBody == null) return errorResponse(400, "body_unreadable");
  const { t: timestamp, v1: signature } = parseStripeSignature(request.headers.get("Stripe-Signature") ?? "");
  if (!timestamp || !signature) return errorResponse(400, "webhook_signature_missing");
  const expected = await hmacSha256Hex(env.STRIPE_WEBHOOK_SECRET, `${timestamp}.${rawBody}`);
  if (!timingSafeEqualHex(expected, signature)) return errorResponse(400, "webhook_signature_invalid");
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, "webhook_payload_invalid");
  }
  await recordWebhookEvent(env, event, rawBody);
  const result = await applySubscriptionEvent(env, event);
  if (!result.ok) return errorResponse(result.status, result.code);
  return jsonResponse({ received: true });
}

export async function payPortal(request, env) {
  if (!stripeConnected(env)) return errorResponse(503, "payment_platform_not_connected");
  if (!env.DB) return errorResponse(503, "db_not_connected");
  const session = await getSession(env, request);
  if (!session) return errorResponse(401, "signed_out");
  const row = await getSubscriptionRow(env, session.sub);
  if (!row?.platform_customer_id) return errorResponse(400, "no_billing_profile");
  const origin = new URL(request.url).origin;
  const result = await createStripeSession(
    env,
    "/billing_portal/sessions",
    new URLSearchParams({ customer: row.platform_customer_id, return_url: `${origin}/pricing/` }),
    "portal_session_failed"
  );
  if (result.error) return result.error;
  if (wantsHtml(request)) {
    return new Response(null, { status: 302, headers: { Location: result.url, "Cache-Control": "no-store" } });
  }
  return jsonResponse({ portal_url: result.url });
}
