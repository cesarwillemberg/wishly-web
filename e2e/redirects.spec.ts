import { expect, test } from "@playwright/test";

import { ownerWithList, roleInviteCode, shareList } from "./support/api";
import { loginQuick } from "./support/ui";

// Links created by the old Flutter web app (and by the API's short-link pages) use `#/…`.
// The hash never reaches the server, so a script in the layout has to translate it.

test("old signed-in hash links open the matching page", async ({ page }) => {
  const { owner, list } = await ownerWithList("hash");
  await loginQuick(page, owner);

  await page.goto(`/#/list/${list.id}`);
  await expect(page).toHaveURL(new RegExp(`/list/${list.id}$`));
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();

  await page.goto("/#/configuracoes");
  await expect(page).toHaveURL(/\/configuracoes$/);

  await page.goto("/#/compartilhar?url=https%3A%2F%2Floja.example%2Ffone&title=Fone");
  await expect(page).toHaveURL(
    /\/compartilhar\?url=https%3A%2F%2Floja\.example%2Ffone&title=Fone$/,
  );
});

test("old public hash links open the shared list and the invite without an account", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("hashpublico");
  const share = await shareList(owner, list.id);
  const invite = await roleInviteCode(owner, list.id, "editor");

  await page.goto(`/#/l/${share.short_code}`);
  await expect(page).toHaveURL(new RegExp(`/l/${share.short_code}$`));
  await expect(page.getByRole("heading", { name: "Casa nova", level: 1 })).toBeVisible();

  await page.goto(`/#/c/${invite}`);
  await expect(page).toHaveURL(new RegExp(`/c/${invite}$`));
  await expect(page.getByRole("heading", { name: "Convite para uma lista" })).toBeVisible();
});

test("a hash that is not an app route is left alone", async ({ page }) => {
  await page.goto("/entrar#qualquer-ancora");
  await expect(page).toHaveURL(/\/entrar#qualquer-ancora$/);
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeVisible();
});
