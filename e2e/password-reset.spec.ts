import { expect, test } from "@playwright/test";

import { CONSENT_DECIDED } from "./support/env";
import { PASSWORD, api, lastLink, mails, registerUser, unique } from "./support/api";
import { ready } from "./support/ui";

const NEW_PASSWORD = "NovaSenha-2026-xyz";

async function askForLink(page: import("@playwright/test").Page, email: string) {
  await page.goto("/esqueci-senha");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(email);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByRole("heading", { name: "Confira o seu e-mail" })).toBeVisible();
}

test("the same answer for an address with an account and one without", async ({ page }) => {
  const user = await registerUser("esqueci");
  const ghost = `${unique("ninguem")}@example.com`;

  await askForLink(page, user.email);
  await expect(page.getByText(user.email)).toBeVisible();
  await askForLink(page, ghost);
  await expect(page.getByText(/Se existir uma conta com/)).toBeVisible();

  expect(mails(user.email, "password-reset")).toHaveLength(1);
  expect(mails(ghost)).toHaveLength(0);
});

test("a typed address must look like one", async ({ page }) => {
  await page.goto("/esqueci-senha");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill("sem-arroba");
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
});

test("the link sets a new password once, ends the old sessions and cannot be used again", async ({
  page,
}) => {
  const user = await registerUser("recupera");
  await askForLink(page, user.email);
  const link = lastLink(user.email);
  expect(link).toContain("/redefinir-senha#t=");

  await page.goto(link);
  await ready(page.getByLabel("Nova senha", { exact: true }));
  // A weak password is refused without spending the link.
  await page.getByLabel("Nova senha", { exact: true }).fill("aaaaaaaaaa1!");
  await page.getByLabel("Confirmar nova senha").fill("aaaaaaaaaa1!");
  await page.getByRole("button", { name: "Alterar senha" }).click();
  await expect(page.getByText("Essa senha é muito comum. Escolha outra.")).toBeVisible();

  await page.getByLabel("Nova senha", { exact: true }).fill(NEW_PASSWORD);
  await page.getByLabel("Confirmar nova senha").fill("outra-coisa-9");
  await page.getByRole("button", { name: "Alterar senha" }).click();
  await expect(page.getByText("As senhas não são iguais.")).toBeVisible();

  await page.getByLabel("Confirmar nova senha").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Alterar senha" }).click();
  await expect(page.getByRole("heading", { name: "Senha alterada" })).toBeVisible();
  // The address no longer carries the secret.
  expect(page.url()).not.toContain("#t=");
  expect(mails(user.email, "password-changed")).toHaveLength(1);

  // Every older session is gone, and so is the old password.
  expect((await api(user.token, "GET", "/api/me")).status).toBe(401);
  expect(
    (await api(null, "POST", "/api/auth/login", { email: user.email, password: PASSWORD })).status,
  ).toBe(401);

  await page.getByRole("link", { name: "Entrar" }).click();
  await expect(page.getByText("Senha alterada. Entre com a nova senha.")).toBeVisible();
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();

  // The same link, a second time.
  await page.context().clearCookies();
  await page.context().addCookies([CONSENT_DECIDED]);
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Este link não vale mais" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pedir um novo link" })).toBeVisible();
});

test("a link that was never valid, or has no token, says so", async ({ page }) => {
  await page.goto("/redefinir-senha");
  await expect(page.getByRole("heading", { name: "Este link não vale mais" })).toBeVisible();
  await page.goto(`/redefinir-senha#t=${"a".repeat(43)}`);
  await expect(page.getByRole("heading", { name: "Este link não vale mais" })).toBeVisible();
});

test("a newer link replaces the older one", async ({ page }) => {
  const user = await registerUser("dois-links");
  await askForLink(page, user.email);
  const first = lastLink(user.email);
  await askForLink(page, user.email);
  const second = lastLink(user.email);
  expect(second).not.toBe(first);

  await page.goto(first);
  await expect(page.getByRole("heading", { name: "Este link não vale mais" })).toBeVisible();
  await page.goto(second);
  await expect(page.getByRole("heading", { name: "Crie uma nova senha" })).toBeVisible();
});
