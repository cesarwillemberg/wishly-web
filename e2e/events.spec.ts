import { expect, test, type Page } from "@playwright/test";

import { createSantaGroup, registerUser, setEventStart } from "./support/api";
import { loginQuick, noHorizontalOverflow, ready } from "./support/ui";

const STORAGE_KEY = "wishly_secret_santa_v1";

const homeEvents = (page: Page) => page.getByRole("region", { name: "Meus eventos" });

async function storedTokens(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
}

test("an account without events sees an empty card with the way to create one", async ({
  page,
}) => {
  const user = await registerUser("eventos-vazio", "Vera");
  await loginQuick(page, user);
  await page.goto("/");
  const section = homeEvents(page);
  await expect(section.getByText(/Nenhum evento ainda/)).toBeVisible();
  await expect(section.getByRole("link", { name: "Criar evento" })).toBeVisible();
  await expect(section.getByRole("link", { name: "Ver todos" })).toHaveCount(0);
});

test("Criar evento asks for the kind; every kind opens its own form", async ({ page }) => {
  const user = await registerUser("eventos-tipo", "Vera");
  await loginQuick(page, user);
  await page.goto("/");
  const create = homeEvents(page).getByRole("link", { name: "Criar evento" });
  await ready(create);
  await create.click();

  await expect(page).toHaveURL(/\/eventos\/novo$/);
  await expect(page.getByRole("heading", { name: "Criar evento", level: 1 })).toBeVisible();
  const types = page.getByRole("list", { name: "Tipos de evento" }).getByRole("listitem");
  await expect(types).toHaveCount(7);
  await expect(page.getByText("Em breve")).toHaveCount(0);
  for (const [label, kind] of [
    ["Chá de bebê", "cha_de_bebe"],
    ["Aniversário", "aniversario"],
    ["Vaquinha", "vaquinha"],
    ["Ajuda", "ajuda"],
    ["Doação", "doacao"],
    ["Outro", "outro"],
  ]) {
    const item = types.filter({ hasText: label });
    await expect(item.getByRole("link")).toHaveAttribute("href", `/eventos/novo/${kind}`);
  }
  const santa = types.filter({ hasText: "Amigo secreto" });
  await expect(santa).not.toContainText("Em breve");
  await santa.getByRole("link").click();
  await expect(page).toHaveURL(/\/amigo-secreto\/novo$/);
  await expect(page.getByLabel("Nome do grupo")).toBeVisible();
});

test("the organizer sees the group on the home page and in Meus eventos", async ({ page }) => {
  const owner = await registerUser("eventos-org", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"], { name: "Natal da firma" });
  await loginQuick(page, owner);
  await page.goto("/");

  const card = homeEvents(page).getByRole("link", { name: /Natal da firma/ });
  await expect(card).toContainText("Amigo secreto");
  await expect(card).toContainText("Organizador");
  await expect(card).toContainText("Aguardando o sorteio");
  await expect(card).toContainText("0 de 3 já entraram");

  await homeEvents(page).getByRole("link", { name: "Ver todos" }).click();
  await expect(page).toHaveURL(/\/eventos$/);
  await expect(page.getByRole("heading", { name: "Meus eventos", level: 1 })).toBeVisible();
  const upcoming = page.getByRole("region", { name: "Próximos" });
  await upcoming.getByRole("link", { name: /Natal da firma/ }).click();
  await expect(page).toHaveURL(new RegExp(`/amigo-secreto/${group.id}$`));

  // The account menu leads to the same page.
  await page.goto("/");
  const account = page.getByRole("button", { name: "Conta" }).first();
  await ready(account);
  await account.click();
  await page.getByRole("menuitem", { name: "Meus eventos" }).click();
  await expect(page).toHaveURL(/\/eventos$/);
});

test("a participant picks a name on the account, removes it and saves it again", async ({
  page,
}) => {
  const owner = await registerUser("eventos-dona", "Olga");
  const guest = await registerUser("eventos-bia", "Bia");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"], { name: "Família" });
  await loginQuick(page, guest);

  await page.goto(`/g/${group.slug}`);
  const bia = page.getByRole("button", { name: "Bia", exact: true });
  await ready(bia);
  await expect(page.getByRole("checkbox", { name: /Guardar na minha conta Wishly/ })).toBeChecked();
  await bia.click();
  await expect(page.getByText("Isso guarda seu nome na sua conta Wishly.")).toBeVisible();
  await page.getByRole("button", { name: "Sou eu", exact: true }).click();
  await expect(page.getByText(/Você entra pela sua conta do Wishly/)).toBeVisible();
  expect(await storedTokens(page)).toBeNull();

  await page.goto("/");
  const card = homeEvents(page).getByRole("link", { name: /Família/ });
  await expect(card).toContainText("Participante");
  await expect(card).toContainText("Você é Bia");
  await expect(card).toHaveAttribute("href", `/g/${group.slug}`);

  // "Remover da minha conta": the part stays in this browser with a new personal link.
  await page.goto(`/g/${group.slug}`);
  const remove = page.getByRole("button", { name: "Remover da minha conta" });
  await ready(remove);
  await remove.click();
  await page.getByRole("button", { name: "Remover", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Seu link pessoal" })).toBeVisible();
  expect(await storedTokens(page)).toContain(group.slug);
  await page.goto("/");
  await expect(homeEvents(page).getByText(/Nenhum evento ainda/)).toBeVisible();
  await page.goto(`/g/${group.slug}`);
  await expect(page.getByText("Você está como")).toContainText("Bia");

  // "Salvar na minha conta" brings it back.
  const save = page.getByRole("button", { name: "Salvar na minha conta" });
  await ready(save);
  await save.click();
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect(page.getByText(/Você entra pela sua conta do Wishly/)).toBeVisible();
  expect(await storedTokens(page)).toBeNull();
  await page.goto("/");
  await expect(homeEvents(page).getByRole("link", { name: /Família/ })).toContainText(
    "Participante",
  );
});

test("unticked, the name stays only in this browser", async ({ page }) => {
  const owner = await registerUser("eventos-mae-org", "Olga");
  const parent = await registerUser("eventos-mae", "Mara");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, parent);

  await page.goto(`/g/${group.slug}`);
  const caio = page.getByRole("button", { name: "Caio", exact: true });
  await ready(caio);
  await page.getByRole("checkbox", { name: /Guardar na minha conta Wishly/ }).uncheck();
  await caio.click();
  await expect(page.getByText("Isso guarda seu nome neste aparelho.")).toBeVisible();
  await page.getByRole("button", { name: "Sou eu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Guarde este link" })).toBeVisible();
  expect(await storedTokens(page)).toContain(group.slug);

  await page.goto("/");
  await expect(homeEvents(page).getByText(/Nenhum evento ainda/)).toBeVisible();
});

test("an event more than a week past leaves the home page but stays in Meus eventos", async ({
  page,
}) => {
  const owner = await registerUser("eventos-passado", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"], { name: "Natal de 2025" });
  setEventStart(group.id, new Date(Date.now() - 10 * 86_400_000).toISOString());
  await loginQuick(page, owner);

  await page.goto("/");
  await expect(homeEvents(page).getByText(/Nenhum evento nos próximos dias/)).toBeVisible();
  await homeEvents(page).getByRole("link", { name: "Ver todos" }).click();
  const past = page.getByRole("region", { name: "Já aconteceram" });
  await expect(past.getByRole("link", { name: /Natal de 2025/ })).toBeVisible();
  await expect(page.getByRole("region", { name: "Próximos" })).toContainText(
    "Nenhum evento pela frente.",
  );
});

test("Meus eventos fits a 390 px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const owner = await registerUser("eventos-390", "Olga");
  await createSantaGroup(owner, ["Ana", "Bia", "Caio"], {
    name: "Amigo secreto da família inteira 2026",
  });
  await loginQuick(page, owner);
  await page.goto("/");
  await expect(homeEvents(page).getByRole("link", { name: /família inteira/ })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.goto("/eventos");
  await expect(page.getByRole("link", { name: /família inteira/ })).toBeVisible();
  await noHorizontalOverflow(page);
  await page.goto("/eventos/novo");
  await expect(page.getByRole("heading", { name: "Criar evento", level: 1 })).toBeVisible();
  await noHorizontalOverflow(page);
});
