import { expect, test } from "@playwright/test";

import { PASSWORD, registerUser, unique } from "./support/api";
import { WEB_URL } from "./support/env";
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

test("another site cannot sign the visitor into an attacker's account", async ({ page }) => {
  const attacker = await registerUser("csrf");
  // localhost and 127.0.0.1 are different sites, so this page is a stranger to the app.
  const evil = WEB_URL.replace("127.0.0.1", "localhost");
  const body = JSON.stringify({ email: attacker.email, password: PASSWORD, x: "" }).slice(0, -2);
  await page.route(`${evil}/ataque`, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<form method="post" enctype="text/plain" action="${WEB_URL}/api/auth/login">
        <input name='${body.replace(/'/g, "&#39;")}' value='"}'></form>
        <script>document.forms[0].submit()</script>`,
    }),
  );
  const answer = page.waitForResponse(`${WEB_URL}/api/auth/login`);
  await page.goto(`${evil}/ataque`);
  expect((await answer).status()).toBe(403);
  const names = (await page.context().cookies(WEB_URL)).map((cookie) => cookie.name);
  expect(names).not.toContain("wishly_session");
});
