"use client";

// The selling funnel's measurement: one tiny helper the tool and its paywall
// moments call. Every event POSTs to /api/_site/events as {name, path, props}
// (owner-accounts.md), preferring navigator.sendBeacon so a click away still
// ships the event; the fallback fetch cancels its response body.
//
// The site's privacy mode (lib/site-config.json, runtimePrivacy.analytics) is
// "aggregate": no sid, and nothing kept in the browser to measure — no cookie,
// no sessionStorage. "Once per session" is therefore kept in memory only: a
// full page reload starts a new one.
const sent = new Set<string>();

export function trackFunnelEvent(
  name: string,
  props?: Record<string, unknown>,
  options?: { dedupKey?: string },
): void {
  if (typeof window === "undefined") return;
  const dedupKey = options?.dedupKey;
  if (dedupKey) {
    if (sent.has(dedupKey)) return;
    sent.add(dedupKey);
  }
  const body = JSON.stringify({ name, path: window.location.pathname, props: props ?? {} });
  try {
    if (navigator.sendBeacon?.(withBasePath("/api/_site/events"), new Blob([body], { type: "application/json" }))) return;
  } catch {
    // fall through to fetch
  }
  void fetch(withBasePath("/api/_site/events"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {
    // Measurement never disturbs the visitor: a failed event stays failed.
  });
}

import { withBasePath } from "./base-path";
