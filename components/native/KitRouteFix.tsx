"use client";

import { useEffect } from "react";
import { BASE_PATH } from "../../lib/base-path";

// The platform's measurement kit posts its events to the absolute path
// /api/_site/events (lib/shipsite-events.ts is platform-owned and rewritten
// every build, so its route cannot be prefixed at source). On the owner's
// domain the site lives under /image-combiner/ and requests outside that path
// belong to the owner's other site, so this component re-points every
// same-origin /api/… call to the prefixed route before the kit mounts — it
// renders just before <SiteEvents /> in the site chrome. On the preview
// (BASE_PATH "") the patch is a no-op.
export function KitRouteFix() {
  useEffect(() => {
    if (!BASE_PATH) return;
    const w = window as typeof window & { __shipsiteApiRoutePatched?: boolean };
    if (w.__shipsiteApiRoutePatched) return;
    w.__shipsiteApiRoutePatched = true;

    const apiPath = (url: unknown): string | null => {
      let raw: string | null = null;
      if (typeof url === "string") raw = url;
      else if (url instanceof URL) raw = url.toString();
      else if (typeof Request !== "undefined" && url instanceof Request) raw = url.url;
      else return null;
      try {
        const parsed = new URL(raw, window.location.origin);
        if (parsed.origin === window.location.origin && parsed.pathname.startsWith("/api/")) {
          return parsed.pathname;
        }
      } catch {
        // Not a URL this patch touches.
      }
      return null;
    };

    const originalFetch = window.fetch.bind(window);
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      const path = apiPath(input);
      return path ? originalFetch(`${BASE_PATH}${path}`, init) : originalFetch(input, init);
    }) as typeof window.fetch;

    const originalBeacon = navigator.sendBeacon?.bind(navigator);
    if (originalBeacon) {
      navigator.sendBeacon = ((url: string | URL, data?: BodyInit | null) => {
        const path = apiPath(url);
        return path ? originalBeacon(`${BASE_PATH}${path}`, data) : originalBeacon(url, data);
      }) as typeof navigator.sendBeacon;
    }
  }, []);

  return null;
}
