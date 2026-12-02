import { expect, test } from "@playwright/test";

import { PASSWORD, registerUser, unique } from "./support/api";
import { loginThroughForm, ready } from "./support/ui";

test("creating an account lands on the lists, and signing out and back in works", async ({
  page,
}) => {
  const email = `${unique("nova")}@example.com`;
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByRole("button", { name: "Não tem conta? Criar conta" }).click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();

  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();

  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar/);

  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
});

test("a wrong password shows the API message and stays on the form", async ({ page }) => {
  const user = await registerUser("senha");
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill("outra-senha-123");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "E-mail ou senha incorretos." }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/entrar/);
});

test("private pages send anonymous visitors to the sign-in form", async ({ page }) => {
  for (const path of ["/", "/configuracoes", "/list/qualquer-id"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/entrar/);
  }
});

test("signing in after being sent to the form returns to the page that was asked for", async ({
  page,
}) => {
  const user = await registerUser("volta");
  await page.goto("/entrar?next=%2Fconfiguracoes");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/configuracoes$/);
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
});

test("the sign-in form and the session survive a reload", async ({ page }) => {
  const user = await registerUser("sessao");
  await loginThroughForm(page, user);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
});

test("a link to /api/auth/clear does not sign out a valid session", async ({ page }) => {
  const user = await registerUser("clear-ok");
  await loginThroughForm(page, user);
  await page.goto("/api/auth/clear");
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).toContain("wishly_session");
});

test("/api/auth/clear removes a session the API rejects", async ({ page, baseURL }) => {
  await page
    .context()
    .addCookies([{ name: "wishly_session", value: "token-invalido", url: baseURL! }]);
  await page.goto("/api/auth/clear");
  await expect(page).toHaveURL(/\/entrar/);
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).not.toContain("wishly_session");
});
