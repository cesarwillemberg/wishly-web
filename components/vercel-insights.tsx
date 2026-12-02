"use client";

import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { redactInsightsUrl } from "@/lib/vercel-insights";

// Both scripts are served by Vercel from this site's own origin and are injected after hydration,
// so they are not part of the initial HTML. Outside Vercel the script requests simply 404.
function analyticsBeforeSend(event: BeforeSendEvent) {
  return { ...event, url: redactInsightsUrl(event.url) };
}

function speedBeforeSend<T extends { url: string }>(event: T) {
  return { ...event, url: redactInsightsUrl(event.url) };
}

export function VercelInsights() {
  return (
    <>
      <Analytics beforeSend={analyticsBeforeSend} />
      <SpeedInsights beforeSend={speedBeforeSend} />
    </>
  );
}
