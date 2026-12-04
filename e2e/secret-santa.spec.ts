import { expect, test } from "@playwright/test";

import { api, registerUser, type SantaGroupPayload } from "./support/api";
import { loginQuick, noHorizontalOverflow, ready } from "./support/ui";

const TEN = ["Ana", "Bia", "Caio", "Duda", "Edu", "Fabi", "Gabi", "Hugo", "Iara", "João"];

test("the organizer creates a group of ten with a couple in under 90 seconds", async ({ page }) => {
  const owner = await registerUser("santa-org", "Olga");
  await loginQuick(page, owner);
  const started = Date.now();

  await page.goto("/");
  await page.getByRole("button", { name: "Conta" }).first().click();
  await page.getByRole("menuitem", { name: "Amigo secreto" }).click();
  await expect(page.getByRole("heading", { name: "Amigo secreto", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Criar amigo secreto" }).click();

  const name = page.getByLabel("Nome do grupo");
  await ready(name);
  await name.fill("Natal da família");
  await page.getByLabel(/Valor máximo/).fill("100");
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByLabel("Quem participa").fill(TEN.join("\n"));
  await page.getByRole("button", { name: "Adicionar nomes" }).click();
  await expect(page.getByText("10 pessoas")).toBeVisible();
  await page.getByText(/^Restrições/).click();
  const people = page.getByRole("group", { name: "Pessoas do grupo" });
  await people.getByRole("button", { name: "Ana", exact: true }).click();
  await people.getByRole("button", { name: "Bia", exact: true }).click();
  await expect(page.getByText("Ana e Bia não tiram um ao outro")).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("até R$ 100,00")).toBeVisible();
  await expect(
    page.getByText(/serão apagados em .* \(120 dias depois da criação\)\./),
  ).toBeVisible();
  await page.getByRole("button", { name: "Criar", exact: true }).click();

  await expect(page).toHaveURL(/\/amigo-secreto/);
  const row = page.locator("section").filter({ hasText: "Natal da família" });
  await expect(row.getByText("0 de 10 já entraram")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(90_000);

  const { data } = await api<{ groups: { id: string }[] }>(
    owner.token,
    "GET",
    "/api/secret-santa/groups",
  );
  const group = await api<SantaGroupPayload & { exclusions: unknown[]; budget_max_cents: number }>(
    owner.token,
    "GET",
    `/api/secret-santa/groups/${data.groups[0]!.id}`,
  );
  expect(group.data.participants).toHaveLength(10);
  expect(group.data.exclusions).toHaveLength(2);
  expect(group.data.budget_max_cents).toBe(10000);
});

test("the wizard keeps what was typed when going back", async ({ page }) => {
  const owner = await registerUser("santa-draft", "Olga");
  await loginQuick(page, owner);
  await page.goto("/amigo-secreto/novo");
  const name = page.getByLabel("Nome do grupo");
  await ready(name);
  await name.fill("Firma");
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByLabel("Quem participa").fill("Ana\nBia\nana");
  await page.getByRole("button", { name: "Adicionar nomes" }).click();
  await expect(page.getByText(/Não incluímos: ana/)).toBeVisible();
  await page.getByRole("button", { name: "Voltar" }).click();
  await expect(page.getByLabel("Nome do grupo")).toHaveValue("Firma");
  await page.reload();
  await expect(page.getByLabel("Nome do grupo")).toHaveValue("Firma");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByText("2 pessoas")).toBeVisible();
});

test("the group list needs an account", async ({ page }) => {
  await page.goto("/amigo-secreto");
  await expect(page).toHaveURL(/\/entrar\?next=%2Famigo-secreto/);
});
