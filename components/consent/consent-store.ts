"use client";

import { useSyncExternalStore } from "react";

import {
  CONSENT_COOKIE,
  type Consent,
  type ConsentChoice,
  consentCookie,
  cookiesToClear,
  isConsentCurrent,
  parseConsent,
  readCookie,
  withdraws,
} from "@/lib/consent";

const CHANGED = "wishly:consent-changed";
const OPEN_PREFERENCES = "wishly:consent-preferences";

/** The stored value while it is a current choice, "" when there is none. */
function currentRaw(): string {
  const raw = readCookie(document.cookie, CONSENT_COOKIE) ?? "";
  return isConsentCurrent(parseConsent(raw), Date.now()) ? raw : "";
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

/**
 * The person's current choice. `ready` is false on the server and during hydration, so nothing
 * (the banner included) is drawn until the browser has read the cookie.
 */
export function useConsent(): { ready: boolean; consent: Consent | null } {
  const raw = useSyncExternalStore<string | null>(subscribe, currentRaw, () => null);
  if (raw === null) return { ready: false, consent: null };
  return { ready: true, consent: raw ? parseConsent(raw) : null };
}

function expire(name: string, domain: string | null) {
  const scope = domain ? `; Domain=${domain}` : "";
  document.cookie = `${name}=; Path=/; Max-Age=0${scope}`;
}

/** Third-party cookies sit on this host or on a parent domain, so try every level. */
function clearThirdPartyCookies(choice: ConsentChoice) {
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0]?.trim() ?? "")
    .filter(Boolean);
  const labels = window.location.hostname.split(".");
  for (const name of cookiesToClear(names, choice)) {
    expire(name, null);
    for (let i = 0; i < labels.length - 1; i += 1) expire(name, `.${labels.slice(i).join(".")}`);
  }
}

/**
 * Stores the choice. Scripts that are already running cannot be unloaded, so turning a category
 * off removes its cookies and reloads the page.
 */
export function saveConsent(choice: ConsentChoice): void {
  const before = parseConsent(currentRaw());
  document.cookie = consentCookie(choice, Date.now(), window.location.protocol === "https:");
  if (withdraws(before, choice)) {
    clearThirdPartyCookies(choice);
    window.location.reload();
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function openConsentPreferences(): void {
  window.dispatchEvent(new Event(OPEN_PREFERENCES));
}

export function onOpenConsentPreferences(listener: () => void): () => void {
  window.addEventListener(OPEN_PREFERENCES, listener);
  return () => window.removeEventListener(OPEN_PREFERENCES, listener);
}
