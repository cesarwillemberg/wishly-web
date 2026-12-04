import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";

import { defineConfig, devices } from "@playwright/test";

import {
  API_DIR,
  API_PORT,
  API_PYTHON,
  API_URL,
  CEP_PORT,
  CEP_URL,
  DB_FILE,
  ONBOARDING_OFF,
  OUTBOX_DIR,
  WEB_PORT,
  WEB_URL,
  apiEnv,
} from "./e2e/support/env";

const reuse = process.env.E2E_REUSE === "1";

// A fresh database for every run. Workers load this file too, so only the main process cleans up.
if (!process.env.TEST_WORKER_INDEX && !reuse) {
  mkdirSync(path.dirname(DB_FILE), { recursive: true });
  for (const suffix of ["", "-wal", "-shm", "-journal"])
    rmSync(`${DB_FILE}${suffix}`, { force: true });
  rmSync(OUTBOX_DIR, { recursive: true, force: true });
}

const desktop = { width: 1280, height: 720 };
const phone = { width: 390, height: 864 };

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: WEB_URL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    // The service worker handles page loads, which would hide them from page.route(). Only
    // e2e/pwa.spec.ts turns it back on.
    serviceWorkers: "block",
    storageState: ONBOARDING_OFF,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: desktop } },
    {
      name: "chromium-phone",
      use: {
        ...devices["Desktop Chrome"],
        viewport: phone,
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
    { name: "webkit-desktop", use: { ...devices["Desktop Safari"], viewport: desktop } },
    {
      name: "webkit-phone",
      use: {
        ...devices["Desktop Safari"],
        viewport: phone,
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 2,
      },
    },
  ],
  webServer: [
    {
      command: "node e2e/support/fake-cep.mjs",
      env: { E2E_CEP_PORT: String(CEP_PORT) },
      url: `${CEP_URL}/health`,
      reuseExistingServer: reuse,
      timeout: 30_000,
    },
    {
      command: `"${API_PYTHON}" -m uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: API_DIR,
      env: apiEnv(),
      url: `${API_URL}/api/health`,
      reuseExistingServer: reuse,
      timeout: 120_000,
    },
    {
      command: `npm run build && npx next start --hostname 127.0.0.1 --port ${WEB_PORT}`,
      env: {
        API_BASE_URL: API_URL,
        // Fake ids, so e2e/consent.spec.ts can see which tools the cookie notice lets through.
        // Their scripts are answered by the test itself and never reach the real vendors.
        NEXT_PUBLIC_GA4_ID: "G-E2ETEST01",
        NEXT_PUBLIC_GOOGLE_ADS_ID: "AW-1234567890",
        NEXT_PUBLIC_META_PIXEL_ID: "1234567890",
        NEXT_PUBLIC_CLARITY_ID: "e2etest01",
        CEP_VIACEP_URL: `${CEP_URL}/ws`,
        CEP_BRASILAPI_URL: `${CEP_URL}/brasilapi`,
      },
      url: `${WEB_URL}/entrar`,
      reuseExistingServer: reuse,
      timeout: 420_000,
    },
  ],
});
