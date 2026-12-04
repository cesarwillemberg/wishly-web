import { expect, test } from "@playwright/test";

import {
  api,
  claimSanta,
  createSantaGroup,
  registerUser,
  type SantaGroupPayload,
} from "./support/api";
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

  await expect(page).toHaveURL(/\/amigo-secreto\/[\w-]+$/);
  await expect(page.getByRole("heading", { name: "Natal da família", level: 1 })).toBeVisible();
  await expect(page.getByText("0 de 10 já entraram")).toBeVisible();
  expect(Date.now() - started).toBeLessThan(90_000);
  await page.getByRole("link", { name: "Amigo secreto" }).click();
  const row = page.locator("section").filter({ hasText: "Natal da família" });
  await expect(row.getByText("0 de 10 já entraram · Aguardando o sorteio")).toBeVisible();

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

test.describe("organizer panel", () => {
  test("invite, draw, redraw and release a name without ever seeing a pair", async ({ page }) => {
    const owner = await registerUser("santa-panel", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio", "Duda", "Edu"]);
    await claimSanta(group, "Bia");
    await loginQuick(page, owner);

    const bodies: string[] = [];
    page.on("response", async (response) => {
      if (!response.url().includes("/api/bff/secret-santa")) return;
      bodies.push(await response.text().catch(() => ""));
    });

    await page.goto(`/amigo-secreto/${group.id}`);
    await expect(page.getByRole("heading", { name: "Família", level: 1 })).toBeVisible();
    await expect(page.getByText("1 de 5 já entraram")).toBeVisible();
    await expect(page.getByText(/serão apagados em/)).toBeVisible();
    const invite = page.getByRole("link", { name: "Convidar pelo WhatsApp" });
    await expect(invite).toHaveAttribute(
      "href",
      new RegExp(`^https://wa\\.me/\\?text=.*%2Fg%2F${group.slug}`),
    );
    await noHorizontalOverflow(page);

    await page.getByRole("button", { name: "Sortear", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByText("Ninguém vê o resultado dos outros, nem você.")).toBeVisible();
    await dialog.getByRole("button", { name: "Sortear", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Sorteio feito" })).toBeVisible();
    await expect(page.getByText("5 pessoas ainda não viram quem tirou.")).toBeVisible();

    await page.getByRole("button", { name: "Sortear de novo" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sortear de novo" }).click();
    await expect(page.getByText("Sorteio refeito. Avise a turma.")).toBeVisible();
    const after = await api<SantaGroupPayload>(
      owner.token,
      "GET",
      `/api/secret-santa/groups/${group.id}`,
    );
    expect(after.data.draw_version).toBe(2);

    await page.getByRole("button", { name: "Opções de Bia" }).click();
    await page.getByRole("menuitem", { name: "Liberar nome" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Liberar nome" }).click();
    await expect(page.getByText("O nome Bia está livre para ser escolhido de novo.")).toBeVisible();
    await expect(page.getByText("0 de 5 já entraram")).toBeVisible();

    expect(bodies.length).toBeGreaterThan(2);
    for (const body of bodies) {
      expect(body).not.toMatch(/receiver"|token|"email"/);
    }
  });

  test("an impossible draw names the person who has no option", async ({ page }) => {
    const owner = await registerUser("santa-imp", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"], {
      exclusions: [
        [0, 1],
        [0, 2],
      ],
    });
    await loginQuick(page, owner);
    await page.goto(`/amigo-secreto/${group.id}`);
    await page.getByRole("button", { name: "Sortear", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sortear", exact: true }).click();
    await expect(page.getByText("Ana não pode tirar ninguém. Tire uma restrição.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sorteio", exact: true })).toBeVisible();
  });

  test("another account cannot open the panel", async ({ page }) => {
    const owner = await registerUser("santa-own", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const other = await registerUser("santa-other", "Outra");
    await loginQuick(page, other);
    await page.goto(`/amigo-secreto/${group.id}`);
    await expect(page.getByText("Esse grupo não existe mais.")).toBeVisible();
  });
});
