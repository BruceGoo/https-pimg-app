-- Migration 0001_init: users, sessions, subscriptions,
-- shipsite_contact_messages, shipsite_webhook_events (+ the site's own
-- analytics events) and their indexes, per owner-accounts.md. Idempotent:
-- every statement is IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS shipsite_users (
  sub TEXT PRIMARY KEY,
  email TEXT,
  name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS shipsite_sessions (
  token_hash TEXT PRIMARY KEY,
  user_sub TEXT NOT NULL,
  user_email TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_user_sub ON shipsite_sessions (user_sub);
CREATE INDEX IF NOT EXISTS idx_shipsite_sessions_expires_at ON shipsite_sessions (expires_at);

CREATE TABLE IF NOT EXISTS shipsite_subscriptions (
  user_sub TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  platform_customer_id TEXT,
  platform_subscription_id TEXT,
  plan_id TEXT NOT NULL,
  status TEXT NOT NULL,
  current_period_end TEXT,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_subscriptions_platform_subscription_id
  ON shipsite_subscriptions (platform_subscription_id);

CREATE TABLE IF NOT EXISTS shipsite_contact_messages (
  id TEXT PRIMARY KEY,
  ip TEXT NOT NULL,
  path TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_contact_messages_ip_created_at
  ON shipsite_contact_messages (ip, created_at);

CREATE TABLE IF NOT EXISTS shipsite_webhook_events (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  event_id TEXT,
  event_type TEXT,
  payload TEXT NOT NULL,
  received_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_webhook_events_event_id
  ON shipsite_webhook_events (event_id);

CREATE TABLE IF NOT EXISTS shipsite_events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  path TEXT NOT NULL,
  props TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_occurred_at ON shipsite_events (occurred_at);
CREATE INDEX IF NOT EXISTS idx_shipsite_events_name ON shipsite_events (name);
