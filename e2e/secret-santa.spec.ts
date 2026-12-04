import { expect, test } from "@playwright/test";

import {
  api,
  claimSanta,
  createSantaGroup,
  drawSanta,
  registerUser,
  santaMe,
  type SantaGroupPayload,
} from "./support/api";
import { ONBOARDING_OFF, WEB_URL } from "./support/env";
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

test.describe("participant page", () => {
  const TOKEN_KEY = "wishly_secret_santa_v1";

  test("from the link to who you drew in three taps, without an account", async ({ browser }) => {
    const owner = await registerUser("santa-tap", "Olga");
    const group = await drawSanta(owner, await createSantaGroup(owner, ["Ana", "Bia", "Caio"]));
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}`);
    await expect(page.getByRole("heading", { name: "Quem é você?" })).toBeVisible();

    await ready(page.getByRole("button", { name: "Ana", exact: true }));
    await page.getByRole("button", { name: "Ana", exact: true }).click(); // 1
    await page.getByRole("button", { name: "Sou eu", exact: true }).click(); // 2
    await expect(page.getByRole("heading", { name: "Guarde este link" })).toBeVisible();
    await page.getByRole("button", { name: "Toque para revelar" }).click(); // 3

    const token = await page.evaluate(
      ([key, slug]) =>
        (JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, string>)[slug],
      [TOKEN_KEY, group.slug] as const,
    );
    expect(token).toBeTruthy();
    const expected = (await santaMe(group.slug, token!)).receiver!.name;
    await expect(page.getByTestId("santa-receiver")).toHaveText(expected);
    await expect(page.getByText("Só você vê quem tirou.")).toBeVisible();
    expect(page.url()).not.toContain(token!);
    await expect.poll(async () => (await santaMe(group.slug, token!)).viewed).toBe(true);
    await context.close();
  });

  test("two people picking the same name: the second one is told", async ({ browser }) => {
    const owner = await registerUser("santa-race", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const contexts = await Promise.all(
      [0, 1].map(() => browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF })),
    );
    const [first, second] = await Promise.all(contexts.map((context) => context.newPage()));
    for (const page of [first!, second!]) {
      await page.goto(`/g/${group.slug}`);
      await ready(page.getByRole("button", { name: "Ana", exact: true }));
      await page.getByRole("button", { name: "Ana", exact: true }).click();
    }
    await first!.getByRole("button", { name: "Sou eu", exact: true }).click();
    await expect(first!.getByText("Você está como")).toBeVisible();
    await second!.getByRole("button", { name: "Sou eu", exact: true }).click();
    await expect(second!.getByText("Alguém acabou de escolher esse nome.")).toBeVisible();
    await expect(second!.getByRole("button", { name: "Ana", exact: true })).toHaveCount(0);
    await Promise.all(contexts.map((context) => context.close()));
  });

  test("the personal link opens the same person elsewhere and leaves the address bar", async ({
    browser,
  }) => {
    const owner = await registerUser("santa-link", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const token = await claimSanta(group, "Bia");
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}#p=${token}`);
    await expect(page.getByText("Você está como")).toContainText("Bia");
    await expect(page.getByRole("heading", { name: "O sorteio ainda não saiu" })).toBeVisible();
    expect(page.url()).toBe(`${WEB_URL}/g/${group.slug}`);
    await page.reload();
    await expect(page.getByText("Você está como")).toContainText("Bia");
    await context.close();
  });

  test("someone missing from the list joins by the link before the draw", async ({ browser }) => {
    const owner = await registerUser("santa-join", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}`);
    await ready(page.getByRole("button", { name: "Não achei meu nome" }));
    await page.getByRole("button", { name: "Não achei meu nome" }).click();
    await page.getByLabel("Seu nome").fill("Zeca");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await expect(page.getByText("Você está como")).toContainText("Zeca");
    const after = await api<SantaGroupPayload>(
      owner.token,
      "GET",
      `/api/secret-santa/groups/${group.id}`,
    );
    expect(after.data.participants.map((person) => person.name)).toContain("Zeca");
    await context.close();
  });

  test("a redraw is announced, and a released name goes back to the list", async ({ browser }) => {
    const owner = await registerUser("santa-redo", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const ana = await claimSanta(group, "Ana");
    const bia = await claimSanta(group, "Bia");
    const drawn = await drawSanta(owner, group);
    await api(null, "POST", `/api/secret-santa/${group.slug}/me/viewed`, undefined, {
      "x-participant-token": ana,
    });
    await drawSanta(owner, drawn, true);

    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}#p=${ana}`);
    await expect(
      page.getByText("O sorteio foi refeito. Veja quem você tirou agora."),
    ).toBeVisible();

    const biaId = group.participants.find((person) => person.name === "Bia")!.id;
    await api(
      owner.token,
      "POST",
      `/api/secret-santa/groups/${group.id}/participants/${biaId}/release`,
    );
    // A hash-only change would not load the page again.
    await page.goto("about:blank");
    await page.goto(`/g/${group.slug}#p=${bia}`);
    await expect(page.getByText("Seu nome foi liberado. Escolha de novo.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Bia", exact: true })).toBeVisible();
    await context.close();
  });

  test("the link preview names the group and never the draw", async ({ request }) => {
    const owner = await registerUser("santa-og", "Olga");
    const group = await drawSanta(owner, await createSantaGroup(owner, ["Ana", "Bia", "Caio"]));
    const html = await (await request.get(`/g/${group.slug}`)).text();
    const title = /<meta property="og:title" content="([^"]*)"/.exec(html)?.[1];
    const description = /<meta property="og:description" content="([^"]*)"/.exec(html)?.[1];
    expect(title).toBe("Amigo secreto Família · Wishly");
    expect(description).toBe("Toque no seu nome para ver quem você tirou.");
    expect(html).toContain('name="robots" content="noindex, nofollow"');
    const response = await request.get(`/g/${group.slug}`);
    expect(response.headers()["referrer-policy"]).toBe("no-referrer");
  });

  for (const theme of ["light", "dark"] as const) {
    test(`fits a phone in the ${theme} theme and reveals without motion when asked`, async ({
      browser,
    }) => {
      const owner = await registerUser(`santa-${theme}`, "Olga");
      const group = await drawSanta(
        owner,
        await createSantaGroup(owner, ["Ana Clara de Souza", "Bia", "Caio"], {
          budget_min_cents: 5000,
          budget_max_cents: 10000,
        }),
      );
      const token = await claimSanta(group, "Ana Clara de Souza");
      const context = await browser.newContext({
        baseURL: WEB_URL,
        storageState: ONBOARDING_OFF,
        viewport: { width: 390, height: 864 },
        reducedMotion: "reduce",
        colorScheme: theme,
      });
      const page = await context.newPage();
      await page.goto(`/g/${group.slug}#p=${token}`);
      await page.getByRole("button", { name: "Toque para revelar" }).click();
      await expect(page.getByTestId("santa-receiver")).toBeVisible();
      await expect(page.getByText("Presente R$ 50,00 a R$ 100,00")).toBeVisible();
      await expect(page.getByText(/serão apagados em/)).toBeVisible();
      await noHorizontalOverflow(page);
      await context.close();
    });
  }
});
