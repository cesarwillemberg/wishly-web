import { expect, test } from "@playwright/test";

import { clickCount, ownerWithList, shareList } from "./support/api";
import { loginQuick, ready } from "./support/ui";

/**
 * Product links: the title opens `buy_url` (the saved link while the test API has no affiliate
 * code) in a new tab, and the click reaches the API through the public BFF, which stores only the
 * store's domain and the origin. Other tests click too, so the counts are compared, not exact.
 */

test("a click on a public list's product opens the store and is counted", async ({ page }) => {
  const { owner, list } = await ownerWithList("afiliado-publico");
  const share = await shareList(owner, list.id);
  await page.goto(`/l/${share.short_code}`);
  const link = page.getByRole("link", { name: "Cafeteira Nespresso" });
  await ready(link);
  await expect(link).toHaveAttribute("href", /^https:\/\/loja\.example\//);
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(
    page.getByText("Alguns links podem gerar comissão para o Wishly, sem custo para você."),
  ).toBeVisible();

  const before = clickCount("loja.example", "public");
  const [store] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await store.close();
  await expect.poll(() => clickCount("loja.example", "public")).toBeGreaterThan(before);
});

test("a member's click on a card title is counted as member", async ({ page }) => {
  const { owner, list } = await ownerWithList("afiliado-membro");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}`);
  const link = page.getByRole("link", { name: "Fone Bluetooth" });
  await ready(link);
  const before = clickCount("loja.example", "member");
  const [store] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  await store.close();
  await expect.poll(() => clickCount("loja.example", "member")).toBeGreaterThan(before);
});
