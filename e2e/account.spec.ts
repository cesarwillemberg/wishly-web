import { expect, test, type Page } from "@playwright/test";

import {
  PASSWORD,
  api,
  lastCode,
  mails,
  newCpf,
  ownerWithList,
  registerLegacyUser,
  registerUser,
  seedNotification,
} from "./support/api";
import { loginQuick, ready } from "./support/ui";

type Me = {
  display_name: string | null;
  has_avatar: boolean;
  email_price_alerts: boolean;
  email: string;
};
const me = async (token: string) => (await api<Me>(token, "GET", "/api/me")).data;

/** A real PNG made by the browser, so the test needs no image file in the repository. */
async function makePng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#e25b2a";
    context.fillRect(0, 0, 600, 400);
    context.fillStyle = "#ffffff";
    context.beginPath();
    context.arc(300, 200, 120, 0, Math.PI * 2);
    context.fill();
    return canvas.toDataURL("image/png");
  });
  return Buffer.from(dataUrl.split(",")[1]!, "base64");
}

test("an account that already has a CPF sees it masked and cannot change it", async ({ page }) => {
  const user = await registerUser("cpf-fixo");
  await loginQuick(page, user);
  await page.goto("/configuracoes");

  await expect(page.getByText("O CPF não pode ser alterado depois de cadastrado.")).toBeVisible();
  await expect(page.getByText(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/)).toBeVisible();
  await expect(page.locator("#settings-cpf")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Trocar CPF" })).toHaveCount(0);
});

test("the display name is cleaned, saved and can be cleared again", async ({ page }) => {
  const user = await registerUser("nome", "Nome Antigo");
  await loginQuick(page, user);
  await page.goto("/configuracoes");

  await ready(page.locator("#settings-name"));
  await page.locator("#settings-name").fill("  Marina   Souza  ");
  await page.getByRole("button", { name: "Salvar nome" }).click();
  await expect(page.getByText("Nome atualizado.")).toBeVisible();
  expect((await me(user.token)).display_name).toBe("Marina Souza");

  await page.locator("#settings-name").fill("");
  await page.getByRole("button", { name: "Salvar nome" }).click();
  await expect(page.getByText("Nome removido.")).toBeVisible();
  expect((await me(user.token)).display_name).toBeNull();

  await page.locator("#settings-name").fill("a".repeat(81));
  await page.getByRole("button", { name: "Salvar nome" }).click();
  await expect(page.getByText("O nome pode ter no máximo 80 caracteres.")).toBeVisible();
});

test("a profile photo is cropped, saved, shown, and can be removed", async ({ page }) => {
  const user = await registerUser("foto", "Foto Teste");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const png = await makePng(page);

  await ready(page.locator('input[type="file"]'));
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
  const crop = page.getByRole("dialog", { name: "Recortar foto" });
  await expect(crop).toBeVisible();
  await expect(crop.getByText("Ampliar")).toBeVisible();
  await crop.getByRole("button", { name: "Salvar foto" }).click();
  await expect(crop).toHaveCount(0);
  await expect(page.getByText("Foto atualizada.")).toBeVisible();
  expect((await me(user.token)).has_avatar).toBe(true);

  const photo = page.locator("main img").first();
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);

  await page.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByText("Foto removida.")).toBeVisible();
  expect((await me(user.token)).has_avatar).toBe(false);
});

test("a file that is not a picture is refused before anything is uploaded", async ({ page }) => {
  const user = await registerUser("arquivo");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  await ready(page.locator('input[type="file"]'));
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "nota.txt", mimeType: "text/plain", buffer: Buffer.from("oi") });
  await expect(page.getByText("Envie uma imagem JPEG, PNG ou WebP.")).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Recortar foto" })).toHaveCount(0);
});

test("changing the password keeps this session and ends the old password", async ({ page }) => {
  const user = await registerUser("senha");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const newPassword = "NovaSenha456!";

  // A wrong current password is a form error, not a reason to sign the person out.
  await ready(page.locator("#settings-password-current"));
  await page.locator("#settings-password-current").fill("errada-123");
  await page.locator("#settings-password-next").fill(newPassword);
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("Senha atual incorreta.")).toBeVisible();
  await expect(page).toHaveURL(/\/configuracoes$/);

  await page.locator("#settings-password-current").fill(PASSWORD);
  await page.locator("#settings-password-next").fill("curta");
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText("A senha precisa ter pelo menos 10 caracteres.")).toBeVisible();

  await page.locator("#settings-password-next").fill(newPassword);
  await page.getByRole("button", { name: "Trocar senha" }).click();
  await expect(page.getByText(/Senha atualizada/)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  const oldLogin = await api(null, "POST", "/api/auth/login", {
    email: user.email,
    password: PASSWORD,
  });
  expect(oldLogin.status).toBe(401);
  const newLogin = await api(null, "POST", "/api/auth/login", {
    email: user.email,
    password: newPassword,
  });
  expect(newLogin.status).toBe(200);
});

test("changing the e-mail needs the password and a code, and warns the old address", async ({
  page,
}) => {
  const user = await registerUser("email");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const next = `novo-${user.email}`;

  await ready(page.locator("#settings-email"));
  await page.locator("#settings-email").fill(next);
  await page.locator("#settings-email-password").fill("errada-123");
  await page.getByRole("button", { name: "Trocar e-mail" }).click();
  await expect(page.getByText("Senha atual incorreta.")).toBeVisible();
  await expect(page).toHaveURL(/\/configuracoes$/);

  await page.locator("#settings-email-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Trocar e-mail" }).click();
  await expect(page.getByText(/O e-mail só muda depois de confirmar/)).toBeVisible();
  // Until the code is typed the account still belongs to the old address.
  expect((await me(user.token)).email).toBe(user.email);
  expect(
    (await api(null, "POST", "/api/auth/login", { email: user.email, password: PASSWORD })).status,
  ).toBe(200);

  const code = page.getByLabel("Código de 6 números");
  await ready(code);
  await code.fill("000000");
  await expect(page.getByText(/Código incorreto/)).toBeVisible();
  await code.fill(lastCode(next, "email_change-code"));
  await expect(page.getByText("E-mail atualizado.")).toBeVisible();

  await page.reload();
  await expect(page.getByText(next)).toBeVisible();
  expect(
    (await api(null, "POST", "/api/auth/login", { email: next, password: PASSWORD })).status,
  ).toBe(200);
  expect(
    (await api(null, "POST", "/api/auth/login", { email: user.email, password: PASSWORD })).status,
  ).toBe(401);
  const notice = mails(user.email, "email-changed");
  expect(notice).toHaveLength(1);
  expect(notice[0]!.text).toContain(next);
});

test("an account from before the sign-up asks for CPF and address is told what is missing", async ({
  page,
}) => {
  const user = await registerLegacyUser("antiga", "Ana Antiga");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const notice = page.getByRole("status").filter({ hasText: "Complete seu cadastro" });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("nome completo, data de nascimento, gênero, CPF e endereço");

  // Personal data.
  await ready(page.locator("#settings-fullName"));
  await page.locator("#settings-fullName").fill("Ana Maria Antiga");
  await page.locator("#settings-birthDate").fill("1985-02-03");
  await page.locator("#settings-gender").selectOption("outro");
  await page.getByRole("button", { name: "Salvar dados" }).click();
  await expect(page.getByText("Dados pessoais atualizados.")).toBeVisible();

  // The CPF needs the password, and a wrong one is a form error, not a sign-out.
  const cpf = newCpf();
  await page.locator("#settings-cpf").fill(cpf);
  await page.locator("#settings-cpf-password").fill("errada-123");
  await page.getByRole("button", { name: "Salvar CPF" }).click();
  await expect(page.getByText("Senha atual incorreta.")).toBeVisible();
  await expect(page).toHaveURL(/\/configuracoes$/);
  await page.locator("#settings-cpf-password").fill(PASSWORD);
  await page.getByRole("button", { name: "Salvar CPF" }).click();
  // Once saved, the CPF is read-only: only the masked number and the notice are shown.
  await expect(page.getByText("O CPF não pode ser alterado depois de cadastrado.")).toBeVisible();
  await expect(page.locator("#settings-cpf")).toHaveCount(0);
  await expect(page.locator("#settings-cpf-password")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Salvar CPF" })).toHaveCount(0);
  // Only the masked number is ever shown, and the full one is nowhere on the page.
  await expect(page.getByText(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`)).toBeVisible();
  expect(await page.content()).not.toContain(cpf);

  // Address, filled from the CEP.
  await page.locator("#settings-address-postalCode").fill("01001000");
  await expect(page.locator("#settings-address-street")).toHaveValue("Praça da Sé");
  await page.locator("#settings-address-number").fill("100");
  await page.getByRole("button", { name: "Salvar endereço" }).click();
  await expect(page.getByText("Endereço atualizado.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Complete seu cadastro")).toHaveCount(0);
  await expect(page.locator("#settings-fullName")).toHaveValue("Ana Maria Antiga");
  await expect(page.locator("#settings-address-city")).toHaveValue("São Paulo");
  const profile = await api<{ cpf_masked: string }>(user.token, "GET", "/api/me/profile");
  expect(profile.data.cpf_masked).toBe(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
  expect(JSON.stringify(profile.data)).not.toContain(cpf);
});

test("a complete account sees no notice and keeps its sign-up data", async ({ page }) => {
  const user = await registerUser("completa", "Clara Completa");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  await expect(page.locator("#settings-fullName")).toHaveValue("Clara Completa Teste");
  await expect(page.locator("#settings-birthDate")).toHaveValue("1990-05-17");
  await expect(page.locator("#settings-address-street")).toHaveValue("Praça da Sé");
  await expect(page.getByText("Complete seu cadastro")).toHaveCount(0);
  await expect(page.getByText(/^\*\*\*\.\d{3}\.\d{3}-\*\*$/)).toBeVisible();
});
test("the e-mail price alert switch is saved", async ({ page }) => {
  const user = await registerUser("alerta");
  await loginQuick(page, user);
  await page.goto("/configuracoes");
  const toggle = page.getByRole("switch", { name: /Receber um e-mail quando o preço/ });
  await expect(toggle).toHaveAttribute("aria-checked", "true");

  await ready(toggle);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(page.getByText("E-mails de preço desligados.")).toBeVisible();
  expect((await me(user.token)).email_price_alerts).toBe(false);

  await page.reload();
  await expect(
    page.getByRole("switch", { name: /Receber um e-mail quando o preço/ }),
  ).toHaveAttribute("aria-checked", "false");
});

test("the theme choice is remembered", async ({ page }) => {
  const user = await registerUser("tema");
  await loginQuick(page, user);
  await page.goto("/configuracoes");

  const dark = page.getByRole("radio", { name: "Escuro" });
  await ready(dark);
  await dark.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem("wishly_theme"))).toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.getByRole("radio", { name: "Claro" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem("wishly_theme"))).toBe("light");
});

test("the bell counts unread price alerts and clears them once they are marked as read", async ({
  page,
}) => {
  const { owner, list, items } = await ownerWithList("sino");
  seedNotification(owner, {
    title: "Preço caiu",
    body: "Cafeteira Nespresso agora custa R$ 499,90",
    listId: list.id,
    itemId: items[0]!.id,
  });
  await loginQuick(page, owner);
  await page.goto("/");

  const bell = page.getByRole("button", { name: "Avisos, 1 sem ler" });
  await expect(bell).toBeVisible();
  await bell.click();
  const dialog = page.getByRole("dialog", { name: "Avisos" });
  await expect(dialog.getByText("Preço caiu")).toBeVisible();
  await expect(dialog.getByText("Cafeteira Nespresso agora custa R$ 499,90")).toBeVisible();
  await expect(dialog.getByRole("link", { name: "Abrir lista" })).toHaveAttribute(
    "href",
    `/list/${list.id}`,
  );

  // Looking at it does not read it; the person does that.
  await dialog.getByRole("button", { name: /^Marcar como lida/ }).click();
  await expect(page.getByRole("button", { name: "Avisos", exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Fechar avisos" }).click();
  const { data } = await api<{ unread: number }>(owner.token, "GET", "/api/notifications");
  expect(data.unread).toBe(0);
});

test("with no alerts the bell says so", async ({ page }) => {
  const user = await registerUser("vazio");
  await loginQuick(page, user);
  await page.goto("/");
  await page.getByRole("button", { name: "Avisos", exact: true }).click();
  await expect(page.getByText("Nenhuma queda de preço por aqui.")).toBeVisible();
});
