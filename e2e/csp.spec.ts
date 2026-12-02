import { expect, test, type Page } from "@playwright/test";
import { ownerWithList, shareList } from "./support/api";
import { loginQuick } from "./support/ui";

/** Records every CSP violation the page reports, from the first script on. */
async function watchViolations(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __cspViolations: string[] }).__cspViolations = seen;
    document.addEventListener("securitypolicyviolation", (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
}

async function violations(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [],
  );
}

test("the site works under its Content-Security-Policy", async ({ page }) => {
  await watchViolations(page);
  const { owner, list } = await ownerWithList("csp");
  const share = await shareList(owner, list.id);

  const response = await page.goto("/entrar");
  expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");
  await expect(page.getByLabel("E-mail")).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.goto(`/l/${share.short_code}`);
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();
  await page.goto("/configuracoes");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
