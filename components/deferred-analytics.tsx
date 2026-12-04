"use client";

import { useEffect } from "react";

import { useConsent } from "@/components/consent/consent-store";
import {
  INTERACTION_EVENTS,
  claritySnippet,
  gtagConfigSnippet,
  gtagSnippet,
  gtagSrc,
  hasAnalytics,
  metaSnippet,
  readAnalyticsIds,
} from "@/lib/analytics";
import { allowedIds } from "@/lib/consent";

const ids = readAnalyticsIds();

// What this page already loaded, so a later choice adds tools without loading any twice.
const loaded = { gtag: false, ga4: false, ads: false, meta: false, clarity: false };
let interacted = false;

function injectInline(code: string) {
  const script = document.createElement("script");
  script.text = code;
  document.head.appendChild(script);
}

function injectSrc(src: string) {
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  document.head.appendChild(script);
}

function loadVendors(allowed: ReturnType<typeof allowedIds>) {
  if (!loaded.gtag) {
    const src = gtagSrc(allowed);
    const snippet = gtagSnippet(allowed);
    if (src && snippet) {
      injectSrc(src);
      injectInline(snippet);
      loaded.gtag = true;
      loaded.ga4 = Boolean(allowed.ga4);
      loaded.ads = Boolean(allowed.ads);
    }
  } else {
    if (allowed.ga4 && !loaded.ga4) {
      injectInline(gtagConfigSnippet(allowed.ga4));
      loaded.ga4 = true;
    }
    if (allowed.ads && !loaded.ads) {
      injectInline(gtagConfigSnippet(allowed.ads));
      loaded.ads = true;
    }
  }
  if (allowed.meta && !loaded.meta) {
    injectInline(metaSnippet(allowed.meta));
    loaded.meta = true;
  }
  if (allowed.clarity && !loaded.clarity) {
    injectInline(claritySnippet(allowed.clarity));
    loaded.clarity = true;
  }
}

/**
 * Third-party tools load only for what the person allowed in the cookie banner, and only after
 * the first interaction. Without a choice nothing loads.
 */
export function DeferredAnalytics() {
  const { consent } = useConsent();
  const statistics = consent?.statistics ?? false;
  const marketing = consent?.marketing ?? false;

  useEffect(() => {
    if (!hasAnalytics(ids)) return;
    const allowed = allowedIds(ids, { statistics, marketing, version: 0, decidedAt: 0 });
    if (interacted) {
      loadVendors(allowed);
      return;
    }
    const start = () => {
      if (interacted) return;
      interacted = true;
      for (const type of INTERACTION_EVENTS) window.removeEventListener(type, start, true);
      loadVendors(allowed);
    };
    for (const type of INTERACTION_EVENTS) {
      window.addEventListener(type, start, { capture: true, passive: true });
    }
    return () => {
      for (const type of INTERACTION_EVENTS) window.removeEventListener(type, start, true);
    };
  }, [statistics, marketing]);

  return null;
}
