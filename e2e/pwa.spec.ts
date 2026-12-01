import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { expect, test, type Page } from "@playwright/test";

import { WEB_URL } from "./support/env";

// Phase 5b: installable PWA with a Serwist service worker. The worker file is built by
// `npm run build`, so these tests run against the production build like the rest of the suite.
// Installing the app and the share sheet still need a real phone.

test.use({ serviceWorkers: "allow" });

type WindowWithMarker = Window & { marker?: string };

async function controlled(page: Page, base = "") {
  await page.goto(`${base}/entrar`);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // clientsClaim takes the first page over; a reload makes sure of it on every engine.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

/**
 * A pass-through server in front of the site whose /sw.js can change between requests.
 * Playwright cannot rewrite the browser's own update fetch of the worker script, so the page is
 * opened through this server to simulate a new deploy.
 */
async function siteWithDeploys() {
  let version = "v1";
  const server: Server = createServer(async (req, res) => {
    try {
      const upstream = await fetch(`${WEB_URL}${req.url}`, { headers: { accept: "*/*" } });
      const headers: Record<string, string> = {};
      upstream.headers.forEach((value, key) => {
        if (!["content-encoding", "content-length", "transfer-encoding"].includes(key)) {
          headers[key] = value;
        }
      });
      let body: Buffer | string = Buffer.from(await upstream.arrayBuffer());
      if (req.url?.split("?")[0] === "/sw.js") body = `${body.toString("utf8")}\n// ${version}`;
      res.writeHead(upstream.status, headers);
      res.end(body);
    } catch {
      res.writeHead(502);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    deploy: (next: string) => (version = next),
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

function checkForUpdate(page: Page) {
  return page.evaluate(() =>
    navigator.serviceWorker.getRegistration().then((reg) => reg?.update()),
  );
}

test("the manifest is installable and keeps the share target", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    lang: "pt-BR",
  });
  const sizes = manifest.icons.map((icon: { sizes: string; purpose: string }) => [
    icon.sizes,
    icon.purpose,
  ]);
  expect(sizes).toEqual(
    expect.arrayContaining([
      ["192x192", "any"],
      ["512x512", "any"],
      ["512x512", "maskable"],
    ]),
  );
  expect(manifest.share_target.action).toBe("/compartilhar");
  for (const icon of manifest.icons) {
    const file = await request.get(icon.src);
    expect(file.ok(), icon.src).toBeTruthy();
  }
});

test("the worker file is never cached by the browser", async ({ request }) => {
  const response = await request.get("/sw.js");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("javascript");
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("the page registers the worker and the viewport covers the notch", async ({ page }) => {
  await controlled(page);
  const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
  expect(scope).toMatch(/\/$/);
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute(
    "content",
    /viewport-fit=cover/,
  );
});

test("a page that cannot be reached falls back to the offline page", async ({ page, context }) => {
  await controlled(page);
  await context.setOffline(true);
  await page.goto("/entrar").catch(() => {});
  await expect(page.getByRole("heading", { name: "Você está sem conexão" })).toBeVisible();
  await context.setOffline(false);
});

test("only the offline page and static files are stored by the worker", async ({ page }) => {
  await controlled(page);
  const stored = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        paths.push(new URL(request.url).pathname);
      }
    }
    return paths;
  });
  expect(stored.length).toBeGreaterThan(0);
  for (const path of stored) expect(path).toMatch(/^\/(offline|_next\/static\/|icons\/)/);
});

test("a new version waits, shows the notice, and does not reload by itself", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "The update check is verified in Chromium.");
  const site = await siteWithDeploys();
  try {
    await controlled(page, site.url);
    await page.evaluate(() => ((window as WindowWithMarker).marker = "before-update"));

    site.deploy("v2");
    await checkForUpdate(page);

    const notice = page.getByRole("status").filter({ hasText: "Há uma nova versão do Wishly." });
    await expect(notice).toBeVisible();
    expect(
      await page.evaluate(
        async () => (await navigator.serviceWorker.getRegistration())?.waiting != null,
      ),
    ).toBe(true);

    // "Depois" hides the notice without touching the page or the parked worker.
    await page.getByRole("button", { name: "Depois" }).click();
    await expect(notice).toBeHidden();
    expect(await page.evaluate(() => (window as WindowWithMarker).marker)).toBe("before-update");
  } finally {
    await site.close();
  }
});

test("accepting the notice activates the new version and reloads", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "The update check is verified in Chromium.");
  const site = await siteWithDeploys();
  try {
    await controlled(page, site.url);
    await page.evaluate(() => ((window as WindowWithMarker).marker = "before-update"));
    site.deploy("v2");
    await checkForUpdate(page);

    await page.getByRole("button", { name: "Atualizar" }).click();
    // The reload clears the marker; afterwards nothing is waiting and no notice remains.
    await expect
      .poll(() =>
        page
          .evaluate(() => (window as WindowWithMarker).marker ?? "reloaded")
          .catch(() => "navigating"),
      )
      .toBe("reloaded");
    await expect
      .poll(() =>
        page
          .evaluate(async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            return [reg?.waiting != null, reg?.active != null];
          })
          .catch(() => "navigating"),
      )
      .toEqual([false, true]);
    await expect(page.getByText("Há uma nova versão do Wishly.")).toBeHidden();
  } finally {
    await site.close();
  }
});
