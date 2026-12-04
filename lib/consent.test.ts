import assert from "node:assert/strict";
import test from "node:test";

import {
  ACCEPT_ALL,
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  CONSENT_VERSION,
  REJECT_OPTIONAL,
  allowedIds,
  consentCookie,
  cookiesToClear,
  isConsentCurrent,
  parseConsent,
  readCookie,
  serializeConsent,
  withdraws,
} from "./consent.ts";

const NOW = 1_800_000_000_000;
const ids = { ga4: "G-ABC123", ads: "AW-123", meta: "1234567890", clarity: "abcd1234" };

test("a stored choice reads back as it was written", () => {
  const consent = parseConsent(serializeConsent({ statistics: true, marketing: false }, NOW));
  assert.deepEqual(consent, {
    statistics: true,
    marketing: false,
    version: CONSENT_VERSION,
    decidedAt: NOW / 1000,
  });
});

test("a missing, broken or odd cookie is no choice", () => {
  assert.equal(parseConsent(null), null);
  assert.equal(parseConsent(""), null);
  assert.equal(parseConsent("%7Bnot-json"), null);
  assert.equal(parseConsent(encodeURIComponent("[1]")), null);
  assert.equal(parseConsent(encodeURIComponent('{"v":1,"s":2,"m":0,"t":5}')), null);
  assert.equal(parseConsent(encodeURIComponent('{"v":1,"s":true,"m":0,"t":5}')), null);
  assert.equal(parseConsent(encodeURIComponent('{"v":0,"s":1,"m":0,"t":5}')), null);
  assert.equal(parseConsent(encodeURIComponent('{"v":1,"s":1,"m":0}')), null);
  assert.equal(parseConsent(encodeURIComponent('{"v":1,"s":1,"m":0,"t":-1}')), null);
});

test("a choice counts for the current version and twelve months", () => {
  const fresh = parseConsent(serializeConsent(ACCEPT_ALL, NOW));
  assert.equal(isConsentCurrent(fresh, NOW + 1000), true);
  assert.equal(isConsentCurrent(fresh, NOW + (CONSENT_MAX_AGE - 10) * 1000), true);
  assert.equal(isConsentCurrent(fresh, NOW + (CONSENT_MAX_AGE + 10) * 1000), false);
  assert.equal(isConsentCurrent(null, NOW), false);
  const old = parseConsent(encodeURIComponent('{"v":0,"s":1,"m":1,"t":1}'));
  assert.equal(old, null);
  assert.equal(isConsentCurrent({ ...fresh!, version: CONSENT_VERSION + 1 }, NOW), false);
  // A clock far in the past of the stored time is not trusted either.
  assert.equal(isConsentCurrent(fresh, NOW - 3_600_000), false);
});

test("statistics allow GA4 and Clarity, marketing allows Ads and Meta", () => {
  const stats = parseConsent(serializeConsent({ statistics: true, marketing: false }, NOW));
  assert.deepEqual(allowedIds(ids, stats), {
    ga4: "G-ABC123",
    clarity: "abcd1234",
    ads: null,
    meta: null,
  });
  const marketing = parseConsent(serializeConsent({ statistics: false, marketing: true }, NOW));
  assert.deepEqual(allowedIds(ids, marketing), {
    ga4: null,
    clarity: null,
    ads: "AW-123",
    meta: "1234567890",
  });
  assert.deepEqual(allowedIds(ids, parseConsent(serializeConsent(ACCEPT_ALL, NOW))), ids);
  const none = { ga4: null, ads: null, meta: null, clarity: null };
  assert.deepEqual(allowedIds(ids, null), none);
  assert.deepEqual(allowedIds(ids, parseConsent(serializeConsent(REJECT_OPTIONAL, NOW))), none);
});

test("only turning a category off asks for a reload", () => {
  const both = parseConsent(serializeConsent(ACCEPT_ALL, NOW));
  assert.equal(withdraws(null, REJECT_OPTIONAL), false);
  assert.equal(withdraws(both, ACCEPT_ALL), false);
  assert.equal(withdraws(both, { statistics: false, marketing: true }), true);
  assert.equal(withdraws(both, { statistics: true, marketing: false }), true);
  const off = parseConsent(serializeConsent(REJECT_OPTIONAL, NOW));
  assert.equal(withdraws(off, ACCEPT_ALL), false);
});

test("only third-party cookies of the categories left off are listed for removal", () => {
  const names = ["wishly_session", CONSENT_COOKIE, "_ga", "_ga_ABC123", "_clck", "_gcl_au", "_fbp"];
  assert.deepEqual(cookiesToClear(names, REJECT_OPTIONAL), [
    "_ga",
    "_ga_ABC123",
    "_clck",
    "_gcl_au",
    "_fbp",
  ]);
  assert.deepEqual(cookiesToClear(names, { statistics: true, marketing: false }), [
    "_gcl_au",
    "_fbp",
  ]);
  assert.deepEqual(cookiesToClear(names, ACCEPT_ALL), []);
});

test("the consent cookie is first-party, lasts a year and is Secure on HTTPS only", () => {
  const secure = consentCookie(ACCEPT_ALL, NOW, true);
  assert.ok(secure.startsWith(`${CONSENT_COOKIE}=`));
  assert.ok(secure.includes("Path=/"));
  assert.ok(secure.includes(`Max-Age=${CONSENT_MAX_AGE}`));
  assert.ok(secure.includes("SameSite=Lax"));
  assert.ok(secure.includes("Secure"));
  assert.equal(consentCookie(ACCEPT_ALL, NOW, false).includes("Secure"), false);
  assert.equal(secure.includes("HttpOnly"), false);
});

test("readCookie finds one cookie by exact name", () => {
  const header = `a=1; ${CONSENT_COOKIE}=xyz; wishly_consent_old=no`;
  assert.equal(readCookie(header, CONSENT_COOKIE), "xyz");
  assert.equal(readCookie(header, "missing"), null);
  assert.equal(readCookie("", CONSENT_COOKIE), null);
});
