import path from "node:path";

import {
  CONSENT_COOKIE,
  CONSENT_MAX_AGE,
  REJECT_OPTIONAL,
  serializeConsent,
} from "../../lib/consent.ts";

/** Ports are different from the dev ones so the suite never talks to a running dev server. */
export const API_PORT = Number(process.env.E2E_API_PORT ?? 47300);
export const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3100);
export const API_URL = `http://127.0.0.1:${API_PORT}`;
export const WEB_URL = `http://127.0.0.1:${WEB_PORT}`;

/** The FastAPI project lives next to this one in the monorepo. */
export const API_DIR = path.resolve(process.env.WISHLY_API_DIR ?? "../wishly-core-api");

export const API_PYTHON =
  process.env.WISHLY_API_PYTHON ??
  path.join(API_DIR, ".venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");

export const DB_FILE = path.resolve("e2e/.tmp/wishly-e2e.db");
export const JWT_SECRET = "e2e-only-secret-not-for-production";

export const SEED_SCRIPT = path.resolve("e2e/support/seed.py");

/** The API writes the e-mails it would send here (WISHLY_MAIL_OUTBOX), so tests can read codes and links. */
export const OUTBOX_DIR = path.resolve("e2e/.tmp/outbox");

/** A stand-in for ViaCEP and BrasilAPI, so the suite never calls the real services. */
export const CEP_PORT = Number(process.env.E2E_CEP_PORT ?? 3199);
export const CEP_URL = `http://127.0.0.1:${CEP_PORT}`;

/** A cookie notice choice made now: optional cookies refused, so no third-party tool ever loads. */
export const CONSENT_DECIDED = {
  name: CONSENT_COOKIE,
  value: serializeConsent(REJECT_OPTIONAL, Date.now()),
  domain: "127.0.0.1",
  path: "/",
  expires: Math.floor(Date.now() / 1000) + CONSENT_MAX_AGE,
  httpOnly: false,
  secure: false,
  sameSite: "Lax" as const,
};
/**
 * Browser state every test starts from: the onboarding tours and checklist turned off, so their
 * overlay never covers what a test clicks, and the cookie notice already answered (everything optional\n * refused), so it never covers the page either. Only e2e/consent.spec.ts starts without that cookie. Contexts made with `browser.newContext()` do not get the
 * config's `use` options, so pass it there too. Only e2e/onboarding.spec.ts turns onboarding on.
 */
export const ONBOARDING_OFF = {
  cookies: [CONSENT_DECIDED],
  origins: [
    { origin: WEB_URL, localStorage: [{ name: "wishly_onboarding_disabled", value: "1" }] },
  ],
};

/** Environment shared by the API server and the Python seeding helper. */
export function apiEnv(): Record<string, string> {
  return {
    JWT_SECRET,
    WISHLY_PII_KEY: "e2e-only-pii-key-not-for-production-0123456789",
    WISHLY_MAIL_OUTBOX: OUTBOX_DIR,
    WISHLY_DB: DB_FILE,
    WISHLY_SCRAPE_INLINE: "1",
    // 0 turns each limiter off: the suite creates many accounts from one address.
    WISHLY_AUTH_RATE: "0",
    WISHLY_ACCOUNT_RATE: "0",
    WISHLY_INVITE_RATE: "0",
    WISHLY_SCRAPE_RATE: "0",
    WISHLY_VERIFY_RATE: "0",
    WISHLY_FORGOT_RATE: "0",
    WISHLY_FORGOT_EMAIL_RATE: "0",
    WISHLY_SANTA_CREATE_RATE: "0",
    WISHLY_SANTA_JOIN_RATE: "0",
    WISHLY_SANTA_EMAIL_RATE: "0",
    PUBLIC_WEB_BASE: WEB_URL,
    CORS_ORIGINS: WEB_URL,
    PYTHONIOENCODING: "utf-8",
  };
}
