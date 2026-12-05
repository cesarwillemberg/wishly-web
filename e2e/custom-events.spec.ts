import { expect, test } from "@playwright/test";

import { registerUser, setPlan } from "./support/api";
import { loginQuick, noHorizontalOverflow, ready } from "./support/ui";

test("with Plus a chá de bebê is born published and a guest answers without an account", async ({
  page,
  browser,
}) => {
  const owner = await registerUser("cha-plus", "Olga");
  setPlan(owner, 30);
  await loginQuick(page, owner);
  await page.goto("/eventos/novo/cha_de_bebe");

  await ready(page.getByLabel("Nome do evento"));
  await page.getByLabel("Nome do evento").fill("Chá da Lia");
  await page.getByLabel("Nome do bebê").fill("Lia");
  await page.getByLabel("É menino ou menina?").selectOption("menina");
  await page.getByLabel("Local").fill("Salão do prédio");
  await page.getByRole("switch", { name: "Mostrar quem confirmou" }).click();
  await page.getByRole("button", { name: "Criar e publicar" }).click();

  await expect(page).toHaveURL(/\/eventos\/[A-Za-z0-9-]+$/);
  await expect(page.getByRole("heading", { name: "Chá da Lia", level: 1 })).toBeVisible();
  await expect(page.getByTestId("event-status")).toHaveText("Publicado");
  const link = (await page.getByTestId("event-link").textContent())?.trim() ?? "";
  expect(link).toMatch(/\/e\/[1-9A-HJ-NP-Za-km-z]{12}$/);

  const guest = await browser.newContext();
  const visitor = await guest.newPage();
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "Chá da Lia", level: 1 })).toBeVisible();
  await expect(visitor.getByText("Bebê: Lia")).toBeVisible();
  await ready(visitor.getByLabel("Seu nome"));
  await visitor.getByLabel("Seu nome").fill("Bia");
  await visitor.getByLabel("Recado", { exact: false }).fill("Parabéns!");
  await visitor.getByRole("button", { name: "Enviar resposta" }).click();
  await expect(visitor.getByTestId("event-my-answer-value")).toHaveText("Vou");
  await expect(visitor.getByRole("list", { name: "Quem vai" })).toContainText("Bia");
  await noHorizontalOverflow(visitor);

  // Back in the same browser, the answer is still there.
  await visitor.reload();
  await expect(visitor.getByTestId("event-my-answer-value")).toHaveText("Vou");
  await guest.close();

  await page.reload();
  await expect(page.getByTestId("event-counts")).toContainText("1 vai");
  await expect(page.getByRole("list", { name: "Quem respondeu" })).toContainText("Parabéns!");
  await page.goto("/eventos");
  await expect(page.getByRole("link", { name: /Chá da Lia/ })).toContainText("Chá de bebê");
});

test("without Plus a vaquinha stays a draft until the pass, and its link opens for nobody", async ({
  page,
  browser,
}) => {
  const owner = await registerUser("vaquinha-free", "Vera");
  await loginQuick(page, owner);
  await page.goto("/eventos/novo/vaquinha");

  await ready(page.getByLabel("Nome do evento"));
  await page.getByLabel("Nome do evento").fill("Bike do Pedro");
  await page.getByRole("button", { name: "Criar rascunho" }).click();
  await expect(page.getByText("Diga para que é a vaquinha.")).toBeVisible();
  await expect(page.getByText("Informe a chave Pix para receber as contribuições.")).toBeVisible();

  await page.getByLabel("Para que é a vaquinha").fill("Uma bicicleta de aniversário");
  await page.getByLabel("Meta").fill("1.500");
  await page.getByLabel("Chave Pix").fill("vera@example.com");
  await page.getByLabel("Nome de quem recebe").fill("Vera Lima");
  await page.getByLabel("Cidade").fill("Recife");
  await page.getByRole("button", { name: "Criar rascunho" }).click();

  await expect(page.getByTestId("event-status")).toHaveText("Rascunho");
  await expect(page.getByTestId("event-pass-offer")).toBeVisible();
  await expect(page.getByTestId("event-goal")).toContainText("R$ 1.500,00");
  await expect(page.getByTestId("event-pix-key")).toHaveText("vera@example.com");
  await expect(page.getByTestId("event-link")).toHaveCount(0);

  const id = page.url().split("/").pop() ?? "";
  const event = await page.request.get(`/api/bff/events/${id}`);
  const slug = ((await event.json()) as { slug: string }).slug;
  const guest = await browser.newContext();
  const visitor = await guest.newPage();
  await visitor.goto(`/e/${slug}`);
  await expect(visitor.getByText("Esse link não está mais disponível.")).toBeVisible();
  await guest.close();
});
