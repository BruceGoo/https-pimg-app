-- 0001_init — Initial schema for the site's D1 database (backend-contract.md).
-- Tables: users, sessions, subscriptions, shipsite_contact_messages,
-- webhook_events (plus shipsite_events, the first-party analytics table
-- owner-accounts.md requires for POST /api/_site/events).
-- Applied by `npx wrangler d1 migrations apply DB --env preview --remote`
-- (and --env production for the release). Never edit an applied migration;
-- add the next one.

-- Google signed-in accounts; read only by the site's own Worker.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  google_sub TEXT UNIQUE,
  created_at TEXT NOT NULL
);

-- Sign-in sessions: the cookie holds the raw token, this table only its
-- SHA-256 hex, so a leaked dump cannot be replayed as cookies.
-- Retention: session lifetime + opportunistic cleanup of expired rows.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- Pro subscription state gating 30 images/job and 12000px export;
-- written only by the signature-verified payment webhook.
CREATE TABLE IF NOT EXISTS subscriptions (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  plan TEXT NOT NULL DEFAULT 'free',
  status TEXT NOT NULL DEFAULT 'none',
  billing_period TEXT,
  current_period_end TEXT,
  platform_customer_ref TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions (status);

-- Contact inbox; read by the owner's Studio. payload is a JSON object with
-- name, email, message and any other field the form has. ip holds the
-- per-visitor rate-limit key (QA's visit header when present, else the
-- address). Retention: 12 months archive after resolution.
CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  ip TEXT,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_contact_messages_ip_created_at
  ON shipsite_contact_messages (ip, created_at);

-- Webhook idempotency: each payment event is applied once. Retention: 90 days.
CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL
);

-- First-party product events (task_start, task_complete, export, checkout,
-- purchase, refund, page_view). Retention: 90 days, deleted opportunistically.
CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
