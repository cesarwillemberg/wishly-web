import path from "node:path";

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

/**
 * Browser state every test starts from: the onboarding tours and checklist turned off, so their
 * overlay never covers what a test clicks. Contexts made with `browser.newContext()` do not get the
 * config's `use` options, so pass it there too. Only e2e/onboarding.spec.ts turns onboarding on.
 */
export const ONBOARDING_OFF = {
  cookies: [],
  origins: [
    { origin: WEB_URL, localStorage: [{ name: "wishly_onboarding_disabled", value: "1" }] },
  ],
};

/** Environment shared by the API server and the Python seeding helper. */
export function apiEnv(): Record<string, string> {
  return {
    JWT_SECRET,
    WISHLY_DB: DB_FILE,
    WISHLY_SCRAPE_INLINE: "1",
    // 0 turns each limiter off: the suite creates many accounts from one address.
    WISHLY_AUTH_RATE: "0",
    WISHLY_ACCOUNT_RATE: "0",
    WISHLY_INVITE_RATE: "0",
    WISHLY_SCRAPE_RATE: "0",
    PUBLIC_WEB_BASE: WEB_URL,
    CORS_ORIGINS: WEB_URL,
    PYTHONIOENCODING: "utf-8",
  };
}
