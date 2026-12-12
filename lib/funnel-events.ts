// The site's own funnel reporting (owner ask: measure the conversion funnel
// end to end — visit → tool used → result seen → paywall seen → checkout).
// Best-effort by design: page flow and the tool must never depend on an event
// succeeding, so every call catches its own errors and never throws.
import { withBasePath } from "./base-path";

const ROUTE = "/api/_site/events";

export type FunnelName =
  | "task_start"
  | "task_complete"
  | "task_error"
  | "export"
  | "paywall_view";

type Recorded = { name: string; path: string; at: string; props: Record<string, unknown> };

declare global {
  interface Window {
    __shipsiteEvents?: Recorded[];
  }
}

/** Report one funnel step; failure is silent by contract (best-effort). */
export function trackFunnel(name: FunnelName, props: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  try {
    const body = {
      name,
      path: window.location.pathname || "/",
      props,
      occurred_at: new Date().toISOString(),
    };
    (window.__shipsiteEvents ||= []).push({
      name,
      path: body.path,
      at: body.occurred_at,
      props,
    });
    const payload = JSON.stringify(body);
    const nav = typeof navigator !== "undefined" ? navigator : undefined;
    if (
      nav &&
      typeof nav.sendBeacon === "function" &&
      nav.sendBeacon(withBasePath(ROUTE), new Blob([payload], { type: "application/json" }))
    ) {
      return;
    }
    void fetch(withBasePath(ROUTE), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: payload,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Funnel reporting must never break the page that reports it.
  }
}

export const funnel = {
  taskStart: (props: Record<string, unknown> = {}) => trackFunnel("task_start", props),
  taskComplete: (props: Record<string, unknown> = {}) => trackFunnel("task_complete", props),
  taskError: (props: Record<string, unknown> = {}) => trackFunnel("task_error", props),
  exportResult: (format: string) => trackFunnel("export", { format }),
  paywallView: (props: Record<string, unknown> = {}) => trackFunnel("paywall_view", props),
};
