import { expect, test, type Page } from "@playwright/test";

import { ownerWithList } from "./support/api";
import { loginQuick } from "./support/ui";

/** Browser requests to the authenticated proxy, in the order they were made. */
function trackBff(page: Page) {
  const paths: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/bff/") && !url.pathname.endsWith("/image")) {
      paths.push(url.pathname.replace("/api/bff/", ""));
    }
  });
  return paths;
}

test("the first load brings the lists with the page instead of asking again", async ({ page }) => {
  const { owner } = await ownerWithList("prefetch-home");
  await loginQuick(page, owner);
  const paths = trackBff(page);

  await page.goto("/");
  await expect(page.getByRole("link", { name: /Casa nova/ })).toBeVisible();
  expect(paths).not.toContain("lists");
});

test("the first load of a list brings its items with the page", async ({ page }) => {
  const { owner, list } = await ownerWithList("prefetch-list");
  await loginQuick(page, owner);
  const paths = trackBff(page);

  await page.goto(`/list/${list.id}`);
  await expect(page.locator("article")).toHaveCount(3);
  expect(paths).not.toContain(`lists/${list.id}/items`);
});

test("moving inside the app still loads the list through the browser", async ({ page }) => {
  const { owner, list } = await ownerWithList("prefetch-nav");
  await loginQuick(page, owner);
  await page.goto("/");
  const link = page.getByRole("link", { name: /Casa nova/ });
  await expect(link).toBeVisible();
  const paths = trackBff(page);

  await link.click();
  await expect(page.locator("article")).toHaveCount(3);
  expect(paths).toContain(`lists/${list.id}/items`);
});
