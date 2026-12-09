"use client";

import { useEffect, useRef } from "react";
import { trackSiteEvent } from "../../lib/site-events";

function isPricingLink(link: HTMLAnchorElement): boolean {
  try {
    const url = new URL(link.href, window.location.href);
    return url.origin === window.location.origin && url.pathname.replace(/\/+$/, "") === "/pricing";
  } catch {
    return false;
  }
}

function pricingLinkLocation(link: HTMLAnchorElement): string {
  if (link.closest(".site-nav")) return "navigation";
  if (link.closest("footer")) return "footer";
  return "content";
}

/** Page arrivals and real pricing-link interactions, with no upgrade-prompt
 * claims: this free-first build has a Pricing navigation link, not a paywall
 * or an upgrade prompt. Refs make Strict Mode effect replays idempotent. */
export function SiteEvents({ path = "" }: { path?: string }) {
  const lastPageView = useRef<string | null>(null);
  const lastPricingCtaShown = useRef<string | null>(null);

  useEffect(() => {
    if (lastPageView.current !== path) {
      lastPageView.current = path;
      trackSiteEvent("page_view");
    }

    if (lastPricingCtaShown.current !== path) {
      const links = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"));
      const visiblePricingLink = links.find((link) => isPricingLink(link) && link.getClientRects().length > 0);
      if (visiblePricingLink) {
        lastPricingCtaShown.current = path;
        trackSiteEvent("pricing_cta_shown", { location: pricingLinkLocation(visiblePricingLink) });
      }
    }
  }, [path]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (!link || !isPricingLink(link)) return;
      trackSiteEvent("pricing_cta_clicked", { location: pricingLinkLocation(link) });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
