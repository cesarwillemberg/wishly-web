import { expect, test } from "@playwright/test";

import { PASSWORD, registerUser } from "./support/api";
import { CONSENT_DECIDED, WEB_URL } from "./support/env";
import { loginThroughForm, ready } from "./support/ui";

test("signing in, signing out and signing back in works", async ({ page }) => {
  const user = await registerUser("entra");
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();

  await page.getByRole("button", { name: "Conta" }).click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar/);

  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
});

test("the sign-in form offers the links and the show/hide button", async ({ page }) => {
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  const password = page.getByLabel("Senha", { exact: true });
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await expect(password).toHaveAttribute("type", "password");

  await expect(page.getByLabel("Manter conectado")).not.toBeChecked();
  await expect(page.getByRole("link", { name: "Esqueci minha senha" })).toHaveAttribute(
    "href",
    "/esqueci-senha",
  );
  await expect(page.getByRole("link", { name: "Criar uma conta" })).toHaveAttribute(
    "href",
    "/cadastro",
  );
});

test("empty fields are named before anything is sent", async ({ page }) => {
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByText("Informe um e-mail válido.")).toBeVisible();
  await page.getByLabel("E-mail").fill("ana@example.com");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByText("Informe a senha.")).toBeVisible();
});

test("without 'Manter conectado' the session ends with the browser, with it lasts a month", async ({
  page,
}) => {
  const user = await registerUser("manter-conectado");
  const session = async () =>
    (await page.context().cookies()).find((cookie) => cookie.name === "wishly_session");

  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  expect((await session())?.expires).toBe(-1); // a session cookie

  await page.context().clearCookies();
  await page.context().addCookies([CONSENT_DECIDED]);
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByLabel("Manter conectado").check();
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  const days = (((await session())?.expires ?? 0) - Date.now() / 1000) / 86_400;
  expect(days).toBeGreaterThan(25);
  expect(days).toBeLessThan(31);
});

test("ten wrong passwords pause the address with a friendly message", async ({ page }) => {
  const user = await registerUser("bloqueio");
  for (let tried = 0; tried < 10; tried += 1) {
    const wrong = await page.request.post("/api/auth/login", {
      data: { email: user.email, password: "senha-errada-123" },
    });
    expect(wrong.status()).toBe(401);
  }
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(user.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Muitas tentativas de entrar" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/entrar/);
});

test("a connection error is explained and the form stays usable", async ({ page }) => {
  await page.route("**/api/auth/login", (route) => route.abort());
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill("ana@example.com");
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Não foi possível falar com o servidor" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Entrar", exact: true })).toBeEnabled();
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
  // `/` is not on this list: without a session it is the landing page (e2e/landing.spec.ts).
  for (const path of ["/configuracoes", "/list/qualquer-id", "/amigo-secreto"]) {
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
