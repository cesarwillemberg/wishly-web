import type { AnalyticsIds } from "./analytics.ts";

/**
 * Cookie consent rules (LGPD). Pure, so Node tests can run them. The choice lives in the
 * `wishly_consent` cookie, written and read by the browser only: reading it on the server would
 * make the root layout dynamic.
 */
export const CONSENT_COOKIE = "wishly_consent";

/** Raise it when a tool or a category is added, so everyone is asked again. */
export const CONSENT_VERSION = 1;

/** Twelve months, in seconds. */
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 365;

export type ConsentChoice = {
  /** GA4 and Clarity. */
  statistics: boolean;
  /** Google Ads and Meta Pixel. */
  marketing: boolean;
};

export type Consent = ConsentChoice & {
  version: number;
  /** Seconds since the epoch. */
  decidedAt: number;
};

export const ACCEPT_ALL: ConsentChoice = { statistics: true, marketing: true };
export const REJECT_OPTIONAL: ConsentChoice = { statistics: false, marketing: false };

/** What each category loads, for the preferences panel and the privacy policy. */
export const CONSENT_CATEGORIES = {
  statistics: { title: "Estatísticas", tools: ["Google Analytics 4", "Microsoft Clarity"] },
  marketing: { title: "Marketing", tools: ["Google Ads", "Meta Pixel"] },
} as const;

/** Third-party cookies each category may leave, removed when the person withdraws consent. */
const THIRD_PARTY_COOKIES: Record<keyof ConsentChoice, RegExp[]> = {
  statistics: [/^_ga/, /^_gid$/, /^_gat/, /^_clck$/, /^_clsk$/, /^_cltk$/, /^CLID$/, /^MUID$/],
  marketing: [/^_gcl/, /^_fbp$/, /^_fbc$/, /^IDE$/],
};

export function readCookie(cookieHeader: string, name: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return null;
}

function flag(value: unknown): boolean | null {
  if (value === 1) return true;
  if (value === 0) return false;
  return null;
}

/** The stored choice, or null when the cookie is missing or not what `serializeConsent` wrote. */
export function parseConsent(raw: string | null | undefined): Consent | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(decodeURIComponent(raw));
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const statistics = flag(record.s);
  const marketing = flag(record.m);
  const version = record.v;
  const decidedAt = record.t;
  if (statistics === null || marketing === null) return null;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) return null;
  if (typeof decidedAt !== "number" || !Number.isFinite(decidedAt) || decidedAt <= 0) return null;
  return { statistics, marketing, version, decidedAt };
}

export function serializeConsent(choice: ConsentChoice, nowMs: number): string {
  const body = {
    v: CONSENT_VERSION,
    s: choice.statistics ? 1 : 0,
    m: choice.marketing ? 1 : 0,
    t: Math.floor(nowMs / 1000),
  };
  return encodeURIComponent(JSON.stringify(body));
}

/** A choice made under this version of the tool list, less than twelve months ago. */
export function isConsentCurrent(consent: Consent | null, nowMs: number): consent is Consent {
  if (!consent || consent.version !== CONSENT_VERSION) return false;
  const age = nowMs / 1000 - consent.decidedAt;
  return age >= -300 && age <= CONSENT_MAX_AGE;
}

/** The tool ids the person allowed. Without a current choice nothing is allowed. */
export function allowedIds(ids: AnalyticsIds, consent: Consent | null): AnalyticsIds {
  const none: AnalyticsIds = { ga4: null, ads: null, meta: null, clarity: null };
  if (!consent) return none;
  return {
    ga4: consent.statistics ? ids.ga4 : null,
    clarity: consent.statistics ? ids.clarity : null,
    ads: consent.marketing ? ids.ads : null,
    meta: consent.marketing ? ids.meta : null,
  };
}

/** Whether a choice removes a category that was on, which needs the page to be reloaded. */
export function withdraws(before: Consent | null, after: ConsentChoice): boolean {
  if (!before) return false;
  return (before.statistics && !after.statistics) || (before.marketing && !after.marketing);
}

/** Names of third-party cookies to delete for the categories the choice leaves off. */
export function cookiesToClear(names: readonly string[], choice: ConsentChoice): string[] {
  const patterns = [
    ...(choice.statistics ? [] : THIRD_PARTY_COOKIES.statistics),
    ...(choice.marketing ? [] : THIRD_PARTY_COOKIES.marketing),
  ];
  return names.filter((name) => patterns.some((pattern) => pattern.test(name)));
}

/** The `document.cookie` assignment that stores a choice. */
export function consentCookie(choice: ConsentChoice, nowMs: number, secure: boolean): string {
  return [
    `${CONSENT_COOKIE}=${serializeConsent(choice, nowMs)}`,
    "Path=/",
    `Max-Age=${CONSENT_MAX_AGE}`,
    "SameSite=Lax",
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}
