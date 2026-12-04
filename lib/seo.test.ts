import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  gtagConfigSnippet,
  gtagSnippet,
  gtagSrc,
  hasAnalytics,
  readAnalyticsIds,
} from "./analytics.ts";
import { jsonLdScript, organizationJsonLd, siteUrl, websiteJsonLd } from "./seo.ts";
import { parseSharePreview, shareDescription, shareTokenOk } from "./share-preview.ts";

test("share identifiers accept 7-character short codes and long tokens only", () => {
  assert.equal(shareTokenOk("Ab12cD3"), true);
  assert.equal(shareTokenOk("a".repeat(43)), true);
  assert.equal(shareTokenOk("a".repeat(200)), true);
  assert.equal(shareTokenOk("Ab12cD"), false);
  assert.equal(shareTokenOk("a".repeat(201)), false);
  assert.equal(shareTokenOk(""), false);
  assert.equal(shareTokenOk("Ab12cD3/../x"), false);
  assert.equal(shareTokenOk("Ab12 cD3"), false);
});

test("site url falls back to the Vercel host and drops a trailing slash", () => {
  assert.equal(siteUrl({}), "https://wishly-web-sigma.vercel.app");
  assert.equal(
    siteUrl({ NEXT_PUBLIC_SITE_URL: "https://wishly.example/" }),
    "https://wishly.example",
  );
});

test("organization and website json-ld keep the required shape", () => {
  const url = "https://wishly-web-sigma.vercel.app";
  const organization = organizationJsonLd(url);
  const website = websiteJsonLd(url);
  assert.equal(organization["@context"], "https://schema.org");
  assert.equal(organization["@type"], "Organization");
  assert.equal(organization.name, "Wishly");
  assert.equal(organization.url, url);
  assert.equal(typeof organization.logo, "string");
  assert.equal(website["@type"], "WebSite");
  assert.equal(website.name, "Wishly");
  assert.equal(website.url, url);
});

test("analytics ids are injected only when they match the vendor shape", () => {
  const empty = readAnalyticsIds({});
  assert.equal(hasAnalytics(empty), false);
  const ids = readAnalyticsIds({
    NEXT_PUBLIC_GA4_ID: "G-ABC123",
    NEXT_PUBLIC_GOOGLE_ADS_ID: "AW-123",
    NEXT_PUBLIC_META_PIXEL_ID: "1234567890",
    NEXT_PUBLIC_CLARITY_ID: "abcd1234",
  });
  assert.deepEqual(ids, {
    ga4: "G-ABC123",
    ads: "AW-123",
    meta: "1234567890",
    clarity: "abcd1234",
  });
  const rejected = readAnalyticsIds({
    NEXT_PUBLIC_GA4_ID: "https://evil.example/script.js",
    NEXT_PUBLIC_GOOGLE_ADS_ID: "not-an-id",
    NEXT_PUBLIC_META_PIXEL_ID: "abc",
    NEXT_PUBLIC_CLARITY_ID: "bad id",
  });
  assert.equal(hasAnalytics(rejected), false);
});

test("the pixel loader waits for the first interaction and has no idle fallback", () => {
  const loader = readFileSync("components/deferred-analytics.tsx", "utf8");
  const events = readFileSync("lib/analytics.ts", "utf8");
  assert.equal(loader.includes("requestIdleCallback"), false);
  assert.equal(loader.includes("setTimeout"), false);
  assert.equal(events.includes("requestIdleCallback"), false);
  for (const event of ["pointerdown", "keydown", "scroll", "touchstart"]) {
    assert.equal(events.includes(`"${event}"`), true);
  }
  assert.equal(loader.includes("INTERACTION_EVENTS"), true);
  // Nothing loads without the person's choice in the cookie banner.
  assert.equal(loader.includes("useConsent"), true);
  assert.equal(loader.includes("allowedIds"), true);
});

test("a Google id added after the first load is configured once, not loaded again", () => {
  assert.equal(gtagConfigSnippet("AW-123"), "gtag('config', 'AW-123');");
  const first = gtagSnippet({ ga4: "G-ABC123", ads: null, meta: null, clarity: null });
  assert.ok(first?.includes("gtag('config', 'G-ABC123');"));
  assert.equal(first?.includes("AW-123"), false);
  assert.equal(gtagSrc({ ga4: null, ads: null, meta: null, clarity: null }), null);
});

test("a public share preview uses the list name and the item count", () => {
  const preview = parseSharePreview({
    list: { name: " Casa " },
    items: [{ id: "1" }, { id: "2" }],
  });
  assert.deepEqual(preview, { name: "Casa", itemCount: 2 });
  assert.equal(shareDescription(preview!), "Casa · 2 itens no Wishly.");
  assert.equal(parseSharePreview({ items: [] }), null);
});

test("json-ld cannot close the script tag", () => {
  const out = jsonLdScript({ name: "</script><script>alert(1)</script>", line: "a\u2028b" });
  assert.equal(out.includes("<"), false);
  assert.equal(out.includes("\u2028"), false);
  assert.deepEqual(JSON.parse(out), {
    name: "</script><script>alert(1)</script>",
    line: "a\u2028b",
  });
});
