export type SiteEventProps = Record<string, string | number | boolean>;

/**
 * Send an anonymous, first-party product event without making the visitor's
 * action wait for analytics. Payloads contain no cookies, identifiers, image
 * data or filenames; callers pass only the action's non-sensitive counts and
 * options. Network and API failures are deliberately invisible to the tool.
 */
export function trackSiteEvent(name: string, props: SiteEventProps = {}): void {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) return;
  try {
    void fetch("/api/_site/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      keepalive: true,
      body: JSON.stringify({ name, path: window.location.pathname, props }),
    }).catch(() => undefined);
  } catch {
    // A blocked or unavailable endpoint must never break the action measured.
  }
}
