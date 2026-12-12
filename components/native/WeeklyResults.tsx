"use client";

import { useEffect, useState } from "react";
import { BASE_PATH } from "../../lib/base-path";

// The real proof shown beside the pricing offer: how many combined images the
// site actually produced in the last 7 days, read from the site's own event
// store (GET /api/_site/stats, which counts rows in D1). Nothing is invented —
// when no one has combined anything yet the count honestly reads 0, and when
// the store cannot be reached the line renders nothing at all.
type Stats = {
  ok: boolean;
  window_days: number;
  counts: Record<string, number>;
  total_events: number;
};

// The kit emits this event when the tool finished a job and the visitor has a
// result in hand (lib/shipsite-steps.ts).
const RESULT_EVENT_NAME = "task_complete";

export function WeeklyResults() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${BASE_PATH}/api/_site/stats`, { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : null))
      .then((stats: Stats | null) => {
        if (cancelled || !stats || typeof stats.counts !== "object" || stats.counts === null) return;
        setCount(stats.counts[RESULT_EVENT_NAME] ?? 0);
      })
      .catch(() => {
        // Leave the line out rather than guess.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (count === null) return null;
  return (
    <p className="offer-note" data-shipsite-weekly-results={count}>
      {count} {count === 1 ? "image was" : "images were"} combined on this site in the last 7 days — every one
      processed in the visitor&rsquo;s own browser.
    </p>
  );
}
