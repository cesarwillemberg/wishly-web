import { expect, test } from "@playwright/test";

import {
  PASSWORD,
  ageCodes,
  expireCodes,
  lastCode,
  mails,
  signUpPending,
  unique,
} from "./support/api";
import { codeBox } from "./support/signup";
import { ready } from "./support/ui";

/** Signs in with an address that never confirmed: the app sends the person to the code page. */
async function signInPending(page: import("@playwright/test").Page, email: string) {
  await page.goto("/entrar");
  await ready(page.getByLabel("E-mail"));
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/confirmar-email/);
  await ready(codeBox(page));
}

test("an unconfirmed address is sent to the code page, a wrong code is counted and the right one signs in", async ({
  page,
}) => {
  const pending = await signUpPending("pendente-login");
  await signInPending(page, pending.email);
  await expect(page.getByRole("heading", { name: "Confirme o seu e-mail" })).toBeVisible();

  const code = lastCode(pending.email);
  const wrong = code === "000000" ? "111111" : "000000";
  await codeBox(page).fill(wrong);
  await expect(
    page.getByRole("alert").filter({ hasText: "Código incorreto. Restam 4 tentativas." }),
  ).toBeVisible();
  await expect(codeBox(page)).toHaveValue("");

  await codeBox(page).fill(code);
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).toContain("wishly_session");
  expect(names).not.toContain("wishly_pending");
});

test("five wrong codes lock the code and a new one is needed", async ({ page }) => {
  const pending = await signUpPending("tentativas");
  await signInPending(page, pending.email);
  const code = lastCode(pending.email);
  const wrong = code === "000000" ? "111111" : "000000";

  for (let tried = 0; tried < 5; tried += 1) {
    await codeBox(page).fill(wrong);
    // Next also keeps a route announcer with role="alert", so the form's own message is picked by id.
    await expect(page.locator("#verify-error")).toBeVisible();
    await codeBox(page).fill("");
  }
  await codeBox(page).fill(code);
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Você errou o código muitas vezes. Peça um novo código." }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Suas listas" })).toHaveCount(0);
});

test("an expired code says so, and a new code can be asked once the minute has passed", async ({
  page,
}) => {
  const pending = await signUpPending("expirado");
  expireCodes(pending.id);
  await signInPending(page, pending.email);
  // The page already knows the last code is gone.
  await expect(page.getByText(/O código anterior expirou/)).toBeVisible();

  await codeBox(page).fill(lastCode(pending.email));
  await expect(
    page.getByRole("alert").filter({ hasText: "O código expirou ou já foi usado. Peça um novo." }),
  ).toBeVisible();

  // Re-sending is paced, one code a minute.
  const wait = page.getByRole("button", { name: /Reenviar código em \d+ s/ });
  await expect(wait).toBeDisabled();
  ageCodes(pending.id);
  await page.reload();
  await ready(codeBox(page));
  await page.getByRole("button", { name: "Reenviar código", exact: true }).click();
  await expect(
    page.getByText("Enviamos um novo código. O anterior deixou de valer."),
  ).toBeVisible();
  expect(mails(pending.email, "signup-code")).toHaveLength(2);
  await expect(page.getByRole("button", { name: /Reenviar código em \d+ s/ })).toBeDisabled();

  await codeBox(page).fill(lastCode(pending.email));
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
});

test("the address can be corrected before confirming, and the new code goes to the new address", async ({
  page,
}) => {
  const pending = await signUpPending("errou-email");
  await signInPending(page, pending.email);
  const fixed = `${unique("certo")}@example.com`;

  await page.getByRole("button", { name: "Usar outro e-mail" }).click();
  await page.getByLabel("E-mail correto").fill(fixed);
  await page.getByRole("button", { name: "Enviar código", exact: true }).click();
  await expect(page.getByText("E-mail corrigido. Enviamos um novo código para ele.")).toBeVisible();
  expect(mails(fixed, "signup-code")).toHaveLength(1);

  await codeBox(page).fill(lastCode(fixed));
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  const login = await page.request.post("/api/auth/login", {
    data: { email: fixed, password: PASSWORD },
  });
  expect(login.ok()).toBeTruthy();
  const old = await page.request.post("/api/auth/login", {
    data: { email: pending.email, password: PASSWORD },
  });
  expect(old.status()).toBe(401);
});

test("the code page is only for someone who has a code to type", async ({ page }) => {
  await page.goto("/confirmar-email");
  await expect(page).toHaveURL(/\/entrar/);
});

test("a confirmed session keeps the length the person chose", async ({ page }) => {
  const pending = await signUpPending("manter");
  await signInPending(page, pending.email);
  // The sign-in form the person came from can still be in the page, hidden, so the box is picked by id.
  await page.locator("#verify-remember").check();
  await codeBox(page).fill(lastCode(pending.email));
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  const session = (await page.context().cookies()).find(
    (cookie) => cookie.name === "wishly_session",
  );
  const inDays = ((session?.expires ?? 0) - Date.now() / 1000) / 86_400;
  expect(inDays).toBeGreaterThan(25);
});
