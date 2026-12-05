import { expect, test } from "@playwright/test";

import {
  addMember,
  api,
  claimSanta,
  createList,
  createSantaGroup,
  drawSanta,
  lastLink,
  mails,
  registerUser,
  unique,
  santaMe,
  seedItems,
  updateItem,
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
  await page.getByRole("menuitem", { name: "Meus eventos" }).click();
  await expect(page.getByRole("heading", { name: "Meus eventos", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Criar evento" }).click();
  await page.getByRole("link", { name: /Amigo secreto/ }).click();

  const name = page.getByLabel("Nome do grupo");
  await ready(name);
  await name.fill("Natal da família");
  await page.getByLabel(/Valor máximo/).fill("100");
  await page.getByRole("button", { name: "Continuar" }).click();

  await page.getByLabel("Quem participa").fill(TEN.join("\n"));
  await page.getByRole("button", { name: "Adicionar nomes" }).click();
  await expect(page.getByLabel("Eu também participo")).toBeChecked();
  await expect(page.getByLabel("Seu nome no grupo")).toHaveValue("Olga");
  await expect(page.getByText("Olga (você)")).toBeVisible();
  await expect(page.getByText("11 pessoas")).toBeVisible();
  await page.getByText(/^Restrições/).click();
  const people = page.getByRole("group", { name: "Pessoas do grupo" });
  await people.getByRole("button", { name: "Ana", exact: true }).click();
  await people.getByRole("button", { name: "Bia", exact: true }).click();
  await expect(page.getByText("Ana e Bia não tiram um ao outro")).toBeVisible();
  await noHorizontalOverflow(page);
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page.getByText("até R$ 100,00")).toBeVisible();
  await expect(page.getByText("Você participa como Olga")).toBeVisible();
  await expect(
    page.getByText(/serão apagados em .* \(120 dias depois da criação\)\./),
  ).toBeVisible();
  await page.getByRole("button", { name: "Criar", exact: true }).click();

  await expect(page).toHaveURL(/\/amigo-secreto\/[\w-]+$/);
  await expect(page.getByRole("heading", { name: "Natal da família", level: 1 })).toBeVisible();
  await expect(page.getByText("1 de 11 já entraram")).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir minha parte" })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(90_000);
  await page.getByRole("link", { name: "Amigo secreto" }).click();
  const row = page.locator("section").filter({ hasText: "Natal da família" });
  await expect(row.getByText("1 de 11 já entraram · Aguardando o sorteio")).toBeVisible();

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
  expect(group.data.participants).toHaveLength(11);
  expect(
    group.data.participants.filter((person) => person.is_me).map((person) => person.name),
  ).toEqual(["Olga"]);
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
  await expect(page.getByText("3 pessoas")).toBeVisible();
  await expect(page.getByText("Olga (você)")).toBeVisible();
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

test.describe("wishlists", () => {
  async function drawerOf(group: SantaGroupPayload, tokens: Record<string, string>, name: string) {
    for (const [person, token] of Object.entries(tokens)) {
      if ((await santaMe(group.slug, token)).receiver?.name === name) return { person, token };
    }
    throw new Error(`nobody drew ${name}`);
  }

  test("a participant's own wishes reach whoever drew them", async ({ browser }) => {
    const owner = await registerUser("santa-wish", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const tokens = {
      Ana: await claimSanta(group, "Ana"),
      Bia: await claimSanta(group, "Bia"),
      Caio: await claimSanta(group, "Caio"),
    };
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}#p=${tokens.Ana}`);
    for (const wish of [
      { title: "Livro de receitas", url: "https://loja.example/livro", price: "49,90" },
      { title: "Caneca", url: "", price: "" },
    ]) {
      await page.getByRole("button", { name: "Adicionar item" }).click();
      const dialog = page.getByRole("dialog", { name: "Adicionar item" });
      await dialog.getByLabel("O que você quer").fill(wish.title);
      await dialog.getByLabel(/Link/).fill(wish.url);
      await dialog.getByLabel(/Preço aproximado/).fill(wish.price);
      await dialog.getByRole("button", { name: "Salvar" }).click();
      await expect(page.getByRole("list", { name: "Meus desejos" })).toContainText(wish.title);
    }
    await page.getByRole("button", { name: "Adicionar item" }).click();
    const dialog = page.getByRole("dialog", { name: "Adicionar item" });
    await dialog.getByLabel("O que você quer").fill("Errado");
    await dialog.getByLabel(/Link/).fill("javascript:alert(1)");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(dialog.getByText("Use um link que comece com http:// ou https://.")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancelar" }).click();

    await drawSanta(owner, group);
    const drawer = await drawerOf(group, tokens, "Ana");
    await page.goto("about:blank");
    await page.goto(`/g/${group.slug}#p=${drawer.token}`);
    await page.getByRole("button", { name: "Toque para revelar" }).click();
    const wishes = page.getByRole("list", { name: "Desejos de Ana" });
    await expect(wishes).toContainText("Livro de receitas");
    await expect(wishes).toContainText("cerca de R$ 49,90");
    await expect(wishes.getByRole("link", { name: "Livro de receitas" })).toHaveAttribute(
      "href",
      "https://loja.example/livro",
    );
    await expect(wishes).toContainText("Caneca");
    await context.close();
  });

  test("a Wishly account links its own list and the drawer sees it", async ({ browser }) => {
    const owner = await registerUser("santa-org-list", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const tokens = {
      Ana: await claimSanta(group, "Ana"),
      Bia: await claimSanta(group, "Bia"),
      Caio: await claimSanta(group, "Caio"),
    };
    const ana = await registerUser("santa-ana", "Ana");
    const list = await createList(ana, "Casa nova");
    const items = seedItems(list.id, [
      { name: "Cafeteira", price: 599.9 },
      { name: "Toalha", price: 59 },
      { name: "Vaso", price: 80 },
    ]);
    updateItem(items[0]!.id, { image_url: "https://img.loja.example/cafeteira.jpg" });
    updateItem(items[2]!.id, { purchased: 1 });
    // A list Ana only edits must not be offered.
    const stranger = await registerUser("santa-dono", "Dono");
    const foreign = await createList(stranger, "Lista de outra pessoa");
    await addMember(stranger, foreign.id, ana, "editor");

    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await loginQuick(page, ana);
    await page.goto(`/g/${group.slug}#p=${tokens.Ana}`);
    await page.getByRole("button", { name: "Usar uma lista minha" }).click();
    const dialog = page.getByRole("dialog", { name: "Usar uma lista minha" });
    await expect(dialog.getByText("Quem tirou você vai ver os itens desta lista.")).toBeVisible();
    await expect(dialog.getByRole("button", { name: /Lista de outra pessoa/ })).toHaveCount(0);
    await dialog.getByRole("button", { name: /Casa nova/ }).click();
    await expect(page.getByText(/Usando a lista Casa nova do Wishly \(2 itens\)/)).toBeVisible();

    await drawSanta(owner, group);
    const drawer = await drawerOf(group, tokens, "Ana");
    const other = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const drawerPage = await other.newPage();
    await drawerPage.goto(`/g/${group.slug}#p=${drawer.token}`);
    await drawerPage.getByRole("button", { name: "Toque para revelar" }).click();
    const wishes = drawerPage.getByRole("list", { name: "Desejos de Ana" });
    await expect(wishes).toContainText("Cafeteira");
    await expect(wishes).toContainText("R$ 599,90");
    await expect(wishes).toContainText("Toalha");
    await expect(wishes).not.toContainText("Vaso");
    await expect(wishes.locator("img")).toHaveAttribute(
      "src",
      new RegExp(
        `^/api/public/secret-santa/${group.slug}/items/${items[0]!.id}/image\\?v=\\w+&sig=\\w+$`,
      ),
    );

    await page.getByRole("button", { name: "Desligar lista" }).click();
    await expect(page.getByRole("button", { name: "Usar uma lista minha" })).toBeVisible();
    await drawerPage.reload();
    await drawerPage.getByRole("button", { name: "Toque para revelar" }).click();
    await expect(drawerPage.getByText("Ana ainda não fez a lista de desejos.")).toBeVisible();
    await Promise.all([context.close(), other.close()]);
  });

  test("without a Wishly session the list option is not offered", async ({ browser }) => {
    const owner = await registerUser("santa-nolist", "Olga");
    const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
    const token = await claimSanta(group, "Ana");
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await page.goto(`/g/${group.slug}#p=${token}`);
    await expect(page.getByRole("button", { name: "Adicionar item" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Usar uma lista minha" })).toHaveCount(0);
    await context.close();
  });
});

test("the personal link and the draw notice arrive by e-mail, only with consent", async ({
  browser,
}) => {
  const owner = await registerUser("santa-mail", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  const token = await claimSanta(group, "Ana");
  const address = `${unique("ana-santa")}@example.com`;
  const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  const page = await context.newPage();
  await page.goto(`/g/${group.slug}#p=${token}`);

  const section = page.getByRole("region", { name: "Receber meu link por e-mail" });
  await section.getByRole("textbox", { name: "E-mail" }).fill(address);
  const consent = section.getByLabel("Quero receber meu link e o aviso do sorteio por e-mail");
  await expect(consent).not.toBeChecked();
  await section.getByRole("button", { name: "Enviar" }).click();
  await expect(section.getByText("Marque a opção para receber por e-mail.")).toBeVisible();
  expect(mails(address)).toHaveLength(0);
  await consent.check();
  await section.getByRole("button", { name: "Enviar" }).click();
  await expect(section.getByText(/Enviamos o seu link para o seu e-mail/)).toBeVisible();

  await expect.poll(() => mails(address, "santa-link").length).toBe(1);
  const link = lastLink(address, "santa-link");
  expect(link).toBe(`${WEB_URL}/g/${group.slug}#p=${token}`);
  expect(mails(address, "santa-link")[0]!.text).toMatch(/serão apagados em/);

  const elsewhere = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  const other = await elsewhere.newPage();
  await other.goto(link);
  await expect(other.getByText("Você está como")).toContainText("Ana");

  await drawSanta(owner, group);
  await expect.poll(() => mails(address, "santa-drawn").length).toBe(1);
  const notice = mails(address, "santa-drawn")[0]!;
  expect(notice.text).toContain(`${WEB_URL}/g/${group.slug}`);
  expect(notice.text).not.toContain("#p=");
  expect(notice.text).not.toMatch(/\b(Bia|Caio)\b/);

  await page.reload();
  await section.getByRole("button", { name: "Parar de receber" }).click();
  await expect(section.getByRole("textbox", { name: "E-mail" })).toBeVisible();
  await Promise.all([context.close(), elsewhere.close()]);
});

test("the participant page offers to create your own group and links the privacy policy", async ({
  browser,
}) => {
  const owner = await registerUser("santa-cta", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  const page = await context.newPage();
  await page.goto(`/g/${group.slug}`);
  await expect(page.getByRole("link", { name: "Crie o seu amigo secreto" })).toHaveAttribute(
    "href",
    "/cadastro?next=%2Famigo-secreto%2Fnovo",
  );
  await page.getByRole("link", { name: "Privacidade" }).click();
  await expect(page.getByText(/grupos de amigo secreto, com os nomes/)).toBeVisible();
  await context.close();
});

test("a wish outside the agreed value is marked, never blocked", async ({ browser }) => {
  const owner = await registerUser("santa-range", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"], {
    budget_min_cents: 5000,
    budget_max_cents: 10000,
  });
  const tokens = {
    Ana: await claimSanta(group, "Ana"),
    Bia: await claimSanta(group, "Bia"),
    Caio: await claimSanta(group, "Caio"),
  };
  const ana = await registerUser("santa-range-ana", "Ana");
  const list = await createList(ana, "Casa nova");
  seedItems(list.id, [{ name: "Cafeteira", price: 599.9 }]);
  await api(ana.token, "PUT", `/api/secret-santa/${group.slug}/me/list`, {
    participant_token: tokens.Ana,
    list_id: list.id,
  });

  const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
  const page = await context.newPage();
  await page.goto(`/g/${group.slug}#p=${tokens.Ana}`);
  for (const wish of [
    { title: "Perfume", price: "150" },
    { title: "Livro", price: "80" },
  ]) {
    await page.getByRole("button", { name: "Adicionar item" }).click();
    const dialog = page.getByRole("dialog", { name: "Adicionar item" });
    await dialog.getByLabel("O que você quer").fill(wish.title);
    await dialog.getByLabel(/Preço aproximado/).fill(wish.price);
    const warning = dialog.getByText(
      "Fora do valor combinado (R$ 50,00 a R$ 100,00). Dá para salvar mesmo assim.",
    );
    if (wish.price === "150") await expect(warning).toBeVisible();
    else await expect(warning).toHaveCount(0);
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("list", { name: "Meus desejos" })).toContainText(wish.title);
  }
  const mine = page.getByRole("list", { name: "Meus desejos" });
  await expect(mine.getByRole("listitem").filter({ hasText: "Perfume" })).toContainText(
    "Fora do valor combinado",
  );
  await expect(mine.getByRole("listitem").filter({ hasText: "Livro" })).not.toContainText(
    "Fora do valor combinado",
  );

  await drawSanta(owner, group);
  let drawerToken = "";
  for (const token of [tokens.Bia, tokens.Caio]) {
    if ((await santaMe(group.slug, token)).receiver?.name === "Ana") drawerToken = token;
  }
  await page.goto("about:blank");
  await page.goto(`/g/${group.slug}#p=${drawerToken}`);
  await page.getByRole("button", { name: "Toque para revelar" }).click();
  // Three rows: all of them show without "Ver mais".
  const wishes = page.getByRole("list", { name: "Desejos de Ana" });
  for (const [title, outside] of [
    ["Perfume", true],
    ["Livro", false],
    ["Cafeteira", true],
  ] as const) {
    const row = wishes.getByRole("listitem").filter({ hasText: title });
    if (outside) await expect(row).toContainText("Fora do valor combinado");
    else await expect(row).not.toContainText("Fora do valor combinado");
  }
  await context.close();
});

test("in a group made without them, the organizer says which person they are", async ({ page }) => {
  const owner = await registerUser("santa-sou-eu", "Olga");
  const group = await createSantaGroup(owner, ["Olga", "Bia", "Caio", "Duda"]);
  await claimSanta(group, "Bia");
  await loginQuick(page, owner);
  await page.goto(`/amigo-secreto/${group.id}`);
  await expect(page.getByRole("heading", { name: "Você participa?" })).toBeVisible();
  await expect(page.getByText("1 de 4 já entraram")).toBeVisible();

  await page.getByRole("button", { name: "Opções de Olga" }).click();
  await page.getByRole("menuitem", { name: "Esse sou eu" }).click();
  await expect(page.getByText("Pronto: você participa por esse nome.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sua parte" })).toBeVisible();
  await expect(page.getByText("2 de 4 já entraram")).toBeVisible();
  await expect(page.getByRole("link", { name: "Abrir minha parte" })).toHaveAttribute(
    "href",
    `/g/${group.slug}`,
  );

  // Someone who already joined by link cannot be taken over.
  await page.getByRole("button", { name: "Opções de Bia" }).click();
  await expect(page.getByRole("menuitem", { name: "Esse sou eu" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Opções de Olga" }).click();
  await page.getByRole("menuitem", { name: "Não sou eu" }).click();
  await expect(page.getByRole("heading", { name: "Você participa?" })).toBeVisible();
  await expect(page.getByText("1 de 4 já entraram")).toBeVisible();

  const refused = await api<{ detail: string }>(
    owner.token,
    "PUT",
    `/api/secret-santa/groups/${group.id}/me`,
    { participant_id: group.participants.find((person) => person.name === "Bia")!.id },
  );
  expect(refused.status).toBe(409);
  expect(refused.data.detail).toBe(
    "Essa pessoa já entrou pelo link. Se for você, libere o nome antes.",
  );
});

test("the organizer adds their own name to a group from the panel", async ({ page }) => {
  const owner = await registerUser("santa-incluir", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await page.goto(`/amigo-secreto/${group.id}`);
  await page.getByRole("button", { name: "Incluir meu nome (Olga)" }).click();
  await expect(page.getByText("Pronto: você está no grupo.")).toBeVisible();
  await expect(page.getByText("1 de 4 já entraram")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sua parte" })).toBeVisible();
});

test.describe("organizer taking part through the account", () => {
  test("opens their own part signed in, without choosing a name or a link", async ({ browser }) => {
    const owner = await registerUser("santa-conta", "Olga");
    const group = await createSantaGroup(owner, ["Olga", "Bia", "Caio"], { organizer_index: 0 });
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await loginQuick(page, owner);
    await page.goto(`/g/${group.slug}`);
    await expect(page.getByText("Você está como")).toContainText("Olga");
    await expect(page.getByRole("heading", { name: "Quem é você?" })).toHaveCount(0);
    await expect(page.getByText(/Você entra pela sua conta do Wishly/)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Guarde este link" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Receber meu link por e-mail" })).toHaveCount(0);
    const stored = await page.evaluate(() => localStorage.getItem("wishly_secret_santa_v1"));
    expect(stored).toBeNull();

    await page.getByRole("button", { name: "Adicionar item" }).click();
    const dialog = page.getByRole("dialog", { name: "Adicionar item" });
    await dialog.getByLabel("O que você quer").fill("Livro");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(page.getByRole("list", { name: "Meus desejos" })).toContainText("Livro");

    await drawSanta(owner, group);
    await page.reload();
    await page.getByRole("button", { name: "Toque para revelar" }).click();
    await expect(page.getByTestId("santa-receiver")).toBeVisible();
    await expect
      .poll(async () => {
        const { data } = await api<SantaGroupPayload>(
          owner.token,
          "GET",
          `/api/secret-santa/groups/${group.id}`,
        );
        return data.participants.find((person) => person.name === "Olga")?.viewed;
      })
      .toBe(true);

    // Someone without a session sees the name as taken.
    const anonymous = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const visitor = await anonymous.newPage();
    await visitor.goto(`/g/${group.slug}`);
    await expect(visitor.getByText(/Já entraram: .*Olga/)).toBeVisible();
    await expect(visitor.getByRole("button", { name: "Olga", exact: true })).toHaveCount(0);
    await Promise.all([context.close(), anonymous.close()]);
  });

  test("after 'Não sou eu' the page asks again, and a personal link wins over the account", async ({
    browser,
  }) => {
    const owner = await registerUser("santa-conta2", "Olga");
    const group = await createSantaGroup(owner, ["Olga", "Bia", "Caio"], { organizer_index: 0 });
    const bia = await claimSanta(group, "Bia");
    const context = await browser.newContext({ baseURL: WEB_URL, storageState: ONBOARDING_OFF });
    const page = await context.newPage();
    await loginQuick(page, owner);

    await page.goto(`/g/${group.slug}#p=${bia}`);
    await expect(page.getByText("Você está como")).toContainText("Bia");
    await page.evaluate(() => localStorage.removeItem("wishly_secret_santa_v1"));

    await api(owner.token, "PUT", `/api/secret-santa/groups/${group.id}/me`, {
      participant_id: null,
    });
    await page.goto("about:blank");
    await page.goto(`/g/${group.slug}`);
    await expect(page.getByRole("heading", { name: "Quem é você?" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Olga", exact: true })).toBeVisible();
    await context.close();
  });
});
