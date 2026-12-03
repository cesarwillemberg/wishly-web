import { expect, test, type Page } from "@playwright/test";

import {
  PASSWORD,
  addMember,
  api,
  ownerWithList,
  registerUser,
  roleInviteCode,
  unique,
} from "./support/api";
import { ONBOARDING_OFF, WEB_URL } from "./support/env";
import { loginQuick, loginThroughForm, ready } from "./support/ui";

async function openList(page: Page, listId: string) {
  await page.goto(`/list/${listId}`);
  await expect(page.locator("article")).toHaveCount(3);
}

test("a viewer reserves inside the list, the owner keeps the surprise until they choose to look", async ({
  page,
  browser,
}) => {
  const { owner, list } = await ownerWithList("dono");
  const bia = await registerUser("leitora", "Bia Leitora");
  await addMember(owner, list.id, bia, "viewer");
  await loginQuick(page, bia);
  await openList(page, list.id);

  // A viewer can read and reserve, but not change anything.
  await expect(page.getByRole("button", { name: "Novo item" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ajustes da lista" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ações" })).toHaveCount(0);
  await expect(page.getByText("Só pode ver", { exact: true })).toBeVisible();

  const coffee = page.locator("article").filter({ hasText: "Cafeteira Nespresso" });
  await coffee.getByRole("button", { name: "Eu vou dar esse" }).click();
  await expect(coffee.getByText("Você marcou este item")).toBeVisible();
  await expect(coffee.getByRole("button", { name: "Desmarcar" })).toBeVisible();
  // Nobody else can take what is already reserved.
  await expect(coffee.getByRole("button", { name: "Eu vou dar esse" })).toHaveCount(0);

  const ownerContext = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  await ownerContext.request.post("/api/auth/login", {
    data: { email: owner.email, password: PASSWORD },
  });
  const ownerPage = await ownerContext.newPage();
  await openList(ownerPage, list.id);
  const ownerCoffee = ownerPage.locator("article").filter({ hasText: "Cafeteira Nespresso" });
  await expect(ownerCoffee.getByText(/Reservado/)).toHaveCount(0);
  await expect(ownerCoffee.getByRole("button", { name: "Eu vou dar esse" })).toHaveCount(0);

  await api(owner.token, "PATCH", `/api/lists/${list.id}/settings`, { show_reservations: true });
  await ownerPage.reload();
  await expect(
    ownerPage.locator("article").filter({ hasText: "Cafeteira Nespresso" }),
  ).toContainText("Reservado por Bia Leitora");
  await ownerContext.close();

  await coffee.getByRole("button", { name: "Desmarcar" }).click();
  await expect(coffee.getByRole("button", { name: "Eu vou dar esse" })).toBeVisible();
});

test("an editor changes the list but does not reserve gifts", async ({ page }) => {
  const { owner, list } = await ownerWithList("dona");
  const caio = await registerUser("editor", "Caio Editor");
  await addMember(owner, list.id, caio, "editor");
  await loginQuick(page, caio);
  await openList(page, list.id);

  await expect(page.getByRole("button", { name: "Novo item" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Categorias" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ajustes da lista" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Eu vou dar esse" })).toHaveCount(0);
  await expect(page.getByText("Pode editar", { exact: true })).toBeVisible();
});

test("the owner adds an existing account by e-mail, changes the role and removes it", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("gestao");
  const dani = await registerUser("dani", "Dani Convidada");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}/acesso`);

  await ready(page.locator("#invite-email"));
  await page.locator("#invite-email").fill(dani.email);
  await page.locator("#invite-role").selectOption("viewer");
  await page.getByRole("button", { name: "Convidar", exact: true }).click();
  await expect(page.getByText("Acesso concedido ao participante.")).toBeVisible();
  await expect(page.getByText("Dani Convidada", { exact: true })).toBeVisible();

  await page.locator(`#role-${dani.id}`).selectOption("editor");
  await expect(page.getByText("Papel do participante atualizado.")).toBeVisible();

  await page.getByRole("button", { name: "Remover Dani Convidada" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByText("Participante removido da lista.")).toBeVisible();
  await expect(page.getByText("Dani Convidada", { exact: true })).toHaveCount(0);
});

test("only the owner manages access: a member sees the people but no controls", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("somente");
  const eli = await registerUser("eli", "Eli Participante");
  await addMember(owner, list.id, eli, "editor");
  await loginQuick(page, eli);
  await page.goto(`/list/${list.id}/acesso`);

  await expect(page.getByRole("heading", { name: "Participantes" })).toBeVisible();
  await expect(page.getByText("Ana Dona")).toBeVisible();
  await expect(page.locator("#invite-email")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Remover / })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Sair da lista" })).toBeVisible();
});

test("a member leaves the list and it disappears from their account", async ({ page }) => {
  const { owner, list } = await ownerWithList("saida");
  const fabi = await registerUser("fabi", "Fabi Saindo");
  await addMember(owner, list.id, fabi, "viewer");
  await loginQuick(page, fabi);
  await page.goto(`/list/${list.id}/acesso`);

  await page.getByRole("button", { name: "Sair da lista" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmar" }).click();
  await expect(page).not.toHaveURL(/\/acesso/);

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Casa nova/ })).toHaveCount(0);
});

test("an invite link shows a preview, survives sign-in and is accepted", async ({ page }) => {
  const { owner, list } = await ownerWithList("convite");
  const code = await roleInviteCode(owner, list.id, "editor");
  const guest = await registerUser("convidada", "Gabi Convidada");

  await page.goto(`/c/${code}`);
  await expect(page.getByRole("heading", { name: "Casa nova" })).toBeVisible();
  await expect(page.getByText("Pode editar", { exact: true })).toBeVisible();
  // No account yet: the invite is visible but cannot be accepted.
  await expect(page.getByRole("button", { name: "Aceitar convite" })).toHaveCount(0);

  await page.getByRole("link", { name: "Entrar ou criar conta" }).click();
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await page.getByLabel("E-mail").fill(guest.email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/c/${code}$`));
  await page.getByRole("button", { name: "Aceitar convite" }).click();
  await expect(page).toHaveURL(new RegExp(`/list/${list.id}$`));
  await expect(page.getByRole("button", { name: "Novo item" })).toBeVisible();
});

test("an invalid invite explains itself instead of failing silently", async ({ page }) => {
  await page.goto("/c/codigo-que-nao-existe");
  await expect(
    page.getByRole("alert").filter({ hasText: "inválido, expirou ou foi cancelado" }),
  ).toBeVisible();
});

test("an e-mail invite that cannot be delivered is reported, never shown as sent", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("entrega");
  await loginQuick(page, owner);
  await page.goto(`/list/${list.id}/acesso`);

  const address = `${unique("novo")}@example.com`;
  await ready(page.locator("#invite-email"));
  await page.locator("#invite-email").fill(address);
  await page.getByRole("button", { name: "Convidar", exact: true }).click();
  await expect(page.getByText(/Não foi possível enviar o convite/).first()).toBeVisible();
  await expect(page.getByText(`Convite enviado para ${address}`)).toHaveCount(0);
});

test("signing in through the invite keeps the owner's own view intact", async ({ page }) => {
  const { owner, list } = await ownerWithList("proprio");
  await loginThroughForm(page, owner);
  await page.goto(`/list/${list.id}`);
  await expect(page.getByRole("button", { name: "Ajustes da lista" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Eu vou dar esse" })).toHaveCount(0);
});
