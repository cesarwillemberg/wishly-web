import { expect, test, type Locator, type Page, type Route } from "@playwright/test";

import {
  api,
  createList,
  createSantaGroup,
  ownerWithList,
  registerUser,
  roleInviteCode,
  setPlan,
} from "./support/api";
import { loginQuick, ready } from "./support/ui";

/**
 * Plans. The test API runs without WISHLY_PLANS_START, so the limits themselves are covered by the
 * API's own tests; here the refusals (402) are answered in the browser with `page.route`, and the
 * site must show the API's message with a way to the plans page. Plus comes from the seed.
 */

const LIMITS = {
  own_lists: "No plano grátis você pode ter até 2 listas. Conheça o Wishly Plus.",
  memberships:
    "No plano grátis você pode participar de 1 lista de outra pessoa. Saia da outra ou conheça o Wishly Plus.",
  santa_people: "No plano grátis cada amigo secreto pode ter até 8 pessoas. Conheça o Wishly Plus.",
};

async function refuse(page: Page, pattern: string, detail: string, method = "POST") {
  await page.route(pattern, (route) =>
    route.request().method() === method
      ? route.fulfill({
          status: 402,
          contentType: "application/json",
          body: JSON.stringify({ detail }),
        })
      : route.continue(),
  );
}

function notice(page: Page, text: string) {
  return page.locator("[data-plan-limit]").filter({ hasText: text });
}

test("a list past the free limit shows the message and leads to the plans page", async ({
  page,
}) => {
  const { owner } = await ownerWithList("plano-listas");
  await loginQuick(page, owner);
  await refuse(page, "**/api/bff/lists", LIMITS.own_lists);
  await page.goto("/");
  // Phones show the short label "Nova".
  const create = page.getByRole("button", { name: /^Nova( lista)?$/ }).first();
  await ready(create);
  await create.click();
  const dialog = page.getByRole("dialog", { name: "Nova lista" });
  await dialog.getByLabel("Nome da lista").fill("Terceira");
  await dialog.getByRole("button", { name: "Criar" }).click();

  await expect(notice(page, LIMITS.own_lists)).toBeVisible();
  await notice(page, LIMITS.own_lists).getByRole("link", { name: "Ver o Wishly Plus" }).click();
  await expect(page).toHaveURL(/\/plano$/);
  await expect(page.getByRole("heading", { name: "Planos", level: 1 })).toBeVisible();
  await expect(page.getByText("R$ 11,90", { exact: true })).toBeVisible();
  await expect(page.getByTestId("current-plan")).toHaveText(/Plano grátis/);
});

test("accepting an invite past the free limit explains why", async ({ page }) => {
  const { owner, list } = await ownerWithList("plano-convite");
  const code = await roleInviteCode(owner, list.id, "viewer");
  const guest = await registerUser("plano-convidada");
  await loginQuick(page, guest);
  await refuse(page, "**/api/bff/invites/*/accept", LIMITS.memberships);
  await page.goto(`/c/${code}`);
  const accept = page.getByRole("button", { name: "Aceitar convite" });
  await ready(accept);
  await accept.click();
  await expect(notice(page, LIMITS.memberships)).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/c/${code}$`));
});

test("a ninth person in a free secret Santa shows the plan message", async ({ page }) => {
  const owner = await registerUser("plano-santa", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await refuse(
    page,
    `**/api/bff/secret-santa/groups/${group.id}/participants`,
    LIMITS.santa_people,
  );
  await page.goto(`/amigo-secreto/${group.id}`);
  const field = page.getByLabel("Incluir pessoa");
  await ready(field);
  await field.fill("Nona");
  await page.getByRole("button", { name: "Incluir", exact: true }).click();
  await expect(notice(page, LIMITS.santa_people)).toBeVisible();
});

test("the settings show the plan and its usage once the plans are on", async ({ page }) => {
  const { owner } = await ownerWithList("plano-uso");
  await loginQuick(page, owner);
  // Plans off (as in the test API): no section yet.
  await page.goto("/configuracoes");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Plano", level: 2 })).toHaveCount(0);

  await page.route("**/api/bff/me/plan", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        plan: "free",
        enforced: true,
        legacy: false,
        plus_status: null,
        plus_until: null,
        limits: { own_lists: 2, shared_lists: 1, memberships: 1, santa_groups: 1, santa_people: 8 },
        usage: { own_lists: 2, shared_lists: 1, memberships: 0, santa_groups: 0 },
      }),
    }),
  );
  await page.reload();
  const section = page.locator("#plano");
  await expect(section.getByRole("heading", { name: "Plano" })).toBeVisible();
  await expect(section.getByTestId("plan-name")).toHaveText("Plano grátis");
  await expect(section.getByText("2 de 2")).toBeVisible();
  await expect(section.getByRole("link", { name: "Conhecer o Wishly Plus" })).toBeVisible();
});

const PLUS_PLAN = {
  plan: "plus",
  enforced: true,
  legacy: false,
  plus_status: "active",
  plus_until: "2027-01-10T00:00:00+00:00",
  limits: {
    own_lists: null,
    shared_lists: null,
    memberships: null,
    santa_groups: null,
    santa_people: 100,
  },
  usage: { own_lists: 1, shared_lists: 1, memberships: 0, santa_groups: 0 },
};

test("subscribing goes to Stripe and back, and waits for the payment", async ({ page }) => {
  const { owner } = await ownerWithList("plano-assinar");
  await loginQuick(page, owner);
  await page.route("**/api/bff/billing/offers", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        available: true,
        offers: [
          { kind: "plus_monthly", price_cents: 1190, currency: "brl", interval: "month" },
          { kind: "plus_yearly", price_cents: 9190, currency: "brl", interval: "year" },
        ],
      }),
    }),
  );
  let chosen: unknown = null;
  await page.route("**/api/bff/billing/checkout", async (route) => {
    chosen = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_e2e" }),
    });
  });
  // Stripe's page stands in as a redirect straight back, as after a payment.
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<script>location.replace(${JSON.stringify(`${new URL(page.url()).origin}/plano/obrigado?session_id=cs_test_e2e`)})</script>`,
    }),
  );
  let syncs = 0;
  await page.route("**/api/bff/billing/sync", (route) => {
    syncs += 1;
    // The first answer is a Pix still settling.
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        syncs === 1 ? { pending: true, plan: null } : { pending: false, plan: PLUS_PLAN },
      ),
    });
  });

  await page.goto("/plano");
  const yearly = page.getByRole("button", { name: "Assinar por ano · R$ 91,90" });
  await ready(yearly);
  await yearly.click();
  await expect(page).toHaveURL(/\/plano\/obrigado\?session_id=cs_test_e2e$/);
  await expect(page.getByText(/Um Pix pode levar alguns instantes/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Wishly Plus ativo" })).toBeVisible();
  expect(chosen).toEqual({ kind: "plus_yearly", method: "card" });
  expect(syncs).toBeGreaterThanOrEqual(2);
});

test("without Stripe switched on, the plans page cannot subscribe yet", async ({ page }) => {
  const { owner } = await ownerWithList("plano-sem-stripe");
  await loginQuick(page, owner);
  await page.goto("/plano");
  await expect(page.getByText("A assinatura abre em breve.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Assinar por mês/ })).toBeDisabled();
});

test("a return address without a payment says so", async ({ page }) => {
  const { owner } = await ownerWithList("plano-sem-sessao");
  await loginQuick(page, owner);
  await page.goto("/plano/obrigado?session_id=x");
  await expect(page.getByRole("heading", { name: "Pagamento não encontrado" })).toBeVisible();
});

test("a Plus account sees its plan in the settings and on the plans page", async ({ page }) => {
  const { owner } = await ownerWithList("plano-plus");
  setPlan(owner, 30);
  await loginQuick(page, owner);
  await page.goto("/configuracoes");
  const section = page.locator("#plano");
  await expect(section.getByTestId("plan-name")).toHaveText("Wishly Plus");
  await expect(section.getByText(/Ativo até/)).toBeVisible();
  await section.getByRole("link", { name: "Ver o seu plano" }).click();
  await expect(page.getByTestId("current-plan")).toHaveText(/Wishly Plus/);
  await expect(page.getByRole("button", { name: /Assinar por mês/ })).toHaveCount(0);

  await page.route("**/api/bff/billing/portal", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "https://billing.stripe.com/p/session/e2e" }),
    }),
  );
  await page.route("https://billing.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Portal</title><h1>Portal da Stripe</h1>",
    }),
  );
  const manage = page.getByRole("button", { name: "Gerenciar assinatura" });
  await ready(manage);
  await manage.click();
  await expect(page).toHaveURL("https://billing.stripe.com/p/session/e2e");
});

test("a read-only list explains itself and hides the editing buttons", async ({ page }) => {
  const { owner, list } = await ownerWithList("plano-leitura");
  await loginQuick(page, owner);
  // The real API has the plans off; the answers are marked read-only in the browser. The list is
  // opened from the home page so its data comes through the browser, not the server prefetch.
  const readOnly = async (route: Route, pick: (data: Record<string, unknown>) => void) => {
    try {
      const response = await route.fetch();
      const data = (await response.json()) as Record<string, unknown>;
      pick(data);
      await route.fulfill({ response, json: data });
    } catch {
      // The page moved on while this answer was on its way: nobody reads it any more.
    }
  };
  await page.route("**/api/bff/lists", (route) =>
    readOnly(route, (data) => {
      for (const entry of data.lists as { id: string; writable: boolean }[]) {
        if (entry.id === list.id) entry.writable = false;
      }
    }),
  );
  await page.route(`**/api/bff/lists/${list.id}/items`, (route) =>
    readOnly(route, (data) => {
      (data.list as { writable: boolean }).writable = false;
    }),
  );
  // A page load starts the lists on the server; moving inside the app asks from the browser.
  await page.goto("/configuracoes");
  await expect(page.getByRole("heading", { name: "Configurações" })).toBeVisible();
  await page.getByRole("link", { name: "Wishly" }).first().click();
  await expect(page.getByText("Só leitura")).toBeVisible();
  const link = page.getByRole("link", { name: /Casa nova/ });
  await ready(link);
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/list/${list.id}$`));
  await expect(page.getByText(/Esta lista está só para leitura no plano grátis/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Novo item" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ajustes da lista" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Escolher listas" })).toBeVisible();
});

test("after Plus, the settings let the owner pick the lists that stay editable", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("plano-escolha");
  const third = await createList(owner, "Aniversário");
  const { data } = await api<{ lists: { id: string; name: string }[] }>(
    owner.token,
    "GET",
    "/api/lists",
  );
  const first = data.lists.find((entry) => entry.name === "Minha lista")!;
  await loginQuick(page, owner);
  const restricted = {
    plan: "free",
    enforced: true,
    legacy: false,
    plus_status: "canceled",
    plus_until: null,
    limits: { own_lists: 2, shared_lists: 1, memberships: 1, santa_groups: 1, santa_people: 8 },
    usage: { own_lists: 3, shared_lists: 1, memberships: 0, santa_groups: 0 },
    restricted: true,
    editable_lists: [first.id, list.id],
  };
  let saved: unknown = null;
  await page.route("**/api/bff/me/plan", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(restricted) }),
  );
  await page.route("**/api/bff/me/plan/editable-lists", async (route) => {
    saved = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ ...restricted, editable_lists: [first.id, third.id] }),
    });
  });
  await page.goto("/configuracoes");
  const chooser = page.getByRole("group", { name: "Listas que continuam editáveis" });
  await expect(chooser.getByLabel("Minha lista")).toBeChecked();
  await expect(chooser.getByLabel("Casa nova")).toBeChecked();
  await expect(chooser.getByLabel("Aniversário")).toBeDisabled();
  await chooser.getByLabel("Casa nova").uncheck();
  await chooser.getByLabel("Aniversário").check();
  await chooser.getByRole("button", { name: "Salvar escolha" }).click();
  await expect(chooser.getByText("Listas editáveis salvas.")).toBeVisible();
  expect(saved).toEqual({ list_ids: [first.id, third.id] });
});

const FREE_ON = {
  plan: "free",
  enforced: true,
  legacy: false,
  plus_status: null,
  plus_until: null,
  limits: { own_lists: 2, shared_lists: 1, memberships: 1, santa_groups: 1, santa_people: 8 },
  usage: { own_lists: 2, shared_lists: 1, memberships: 0, santa_groups: 1 },
  restricted: false,
  editable_lists: [],
  passes: [] as { kind: string; target_id: string; expires_at: string }[],
};

const PASS_OFFERS = {
  available: true,
  offers: [
    { kind: "plus_monthly", price_cents: 1190, currency: "brl", interval: "month" },
    { kind: "pass_list", price_cents: 3190, currency: "brl", interval: null },
    { kind: "pass_santa", price_cents: 1690, currency: "brl", interval: null },
  ],
};

async function plansOn(page: Page, plan: typeof FREE_ON = FREE_ON) {
  await page.route("**/api/bff/me/plan", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(plan) }),
  );
  await page.route("**/api/bff/billing/offers", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(PASS_OFFERS) }),
  );
}

test("a free organizer buys the pass of a group and comes back to it", async ({ page }) => {
  const owner = await registerUser("plano-passe", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await plansOn(page);
  let chosen: unknown = null;
  await page.route("**/api/bff/billing/checkout", async (route) => {
    chosen = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_pass" }),
    });
  });
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<script>location.replace(${JSON.stringify(`${new URL(page.url()).origin}/plano/obrigado?session_id=cs_test_pass`)})</script>`,
    }),
  );
  await page.route("**/api/bff/billing/sync", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        pending: false,
        plan: FREE_ON,
        purchase: "pass_santa",
        target_id: group.id,
      }),
    }),
  );

  await page.goto(`/amigo-secreto/${group.id}`);
  const buy = page.getByRole("button", { name: "Liberar este grupo · R$ 16,90" });
  await ready(buy);
  await buy.click();
  await expect(page.getByRole("heading", { name: "Evento liberado" })).toBeVisible();
  expect(chosen).toEqual({ kind: "pass_santa", target_id: group.id, method: "card" });
  await page.getByRole("link", { name: "Voltar ao grupo" }).click();
  await expect(page).toHaveURL(new RegExp(`/amigo-secreto/${group.id}$`));
});

test("a group or a list with a pass shows until when, and the offer is gone", async ({ page }) => {
  const { owner, list } = await ownerWithList("plano-passe-ativo");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await plansOn(page, {
    ...FREE_ON,
    passes: [
      { kind: "santa", target_id: group.id, expires_at: "2027-02-10T12:00:00+00:00" },
      { kind: "list", target_id: list.id, expires_at: "2027-12-04T12:00:00+00:00" },
    ],
  });
  await page.goto(`/amigo-secreto/${group.id}`);
  await expect(page.getByTestId("event-pass")).toHaveText(
    /Evento liberado até 10 de fevereiro de 2027/,
  );
  await expect(page.getByRole("button", { name: /Liberar este grupo/ })).toHaveCount(0);

  await page.goto(`/list/${list.id}`);
  const settings = page.getByRole("button", { name: "Ajustes da lista" });
  await ready(settings);
  await settings.click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  await expect(dialog.getByTestId("event-pass")).toHaveText(
    /Evento liberado até 4 de dezembro de 2027/,
  );
});

test("the list settings offer the pass to a free account", async ({ page }) => {
  const { owner, list } = await ownerWithList("plano-passe-lista");
  await loginQuick(page, owner);
  await plansOn(page);
  await page.goto(`/list/${list.id}`);
  const settings = page.getByRole("button", { name: "Ajustes da lista" });
  await ready(settings);
  await settings.click();
  const dialog = page.getByRole("dialog", { name: "Ajustes da lista" });
  await expect(
    dialog.getByRole("button", { name: "Liberar este evento · R$ 31,90" }),
  ).toBeVisible();
});

const PIX_UNAVAILABLE =
  "O pagamento por Pix não está disponível agora. Escolha Cartão para continuar.";

const PLUS_OFFERS = {
  available: true,
  offers: [
    { kind: "plus_monthly", price_cents: 1190, currency: "brl", interval: "month" },
    { kind: "plus_yearly", price_cents: 9190, currency: "brl", interval: "year" },
  ],
};

/** Plus on a year paid once by Pix, ending `days` from now. */
function pixYearPlan(days: number) {
  return {
    ...PLUS_PLAN,
    plus_status: "pix_year",
    plus_until: new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString(),
  };
}

async function stubPlan(page: Page, plan: unknown, offers: unknown = PLUS_OFFERS) {
  await page.route("**/api/bff/me/plan", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(plan) }),
  );
  await page.route("**/api/bff/billing/offers", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(offers) }),
  );
}

/** Picks a payment option the way a person does: the radio itself is hidden behind its label. */
async function choose(radio: Locator) {
  await radio.locator("xpath=ancestor::label[1]").click();
  await expect(radio).toBeChecked();
}

/** Stripe's Checkout page, answered in the browser. */
async function stubStripe(page: Page) {
  await page.route("https://checkout.stripe.com/**", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<title>Stripe</title><h1>Pagamento na Stripe</h1>",
    }),
  );
}

test("the pass card asks how to pay, and a refused Pix leaves Cartão open", async ({ page }) => {
  const owner = await registerUser("plano-passe-pix", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await plansOn(page);
  const bodies: unknown[] = [];
  await page.route("**/api/bff/billing/checkout", async (route) => {
    const body = route.request().postDataJSON() as { method?: string };
    bodies.push(body);
    await route.fulfill(
      body.method === "pix"
        ? {
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ detail: PIX_UNAVAILABLE }),
          }
        : {
            contentType: "application/json",
            body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_card" }),
          },
    );
  });
  await stubStripe(page);

  await page.goto(`/amigo-secreto/${group.id}`);
  const offer = page.getByTestId("event-pass-offer");
  const choice = offer.getByRole("group", { name: "Como pagar" });
  const card = choice.getByRole("radio", { name: "Cartão" });
  const pix = choice.getByRole("radio", { name: "Pix" });
  const buy = offer.getByRole("button", { name: "Liberar este grupo · R$ 16,90" });
  await ready(pix);
  await expect(card).toBeChecked();
  await expect(pix).not.toBeChecked();

  await choose(pix);
  await expect(offer.getByText("O código Pix vale por 1 hora.")).toBeVisible();
  await buy.click();
  await expect(offer.getByRole("alert")).toHaveText(PIX_UNAVAILABLE);
  expect(bodies[0]).toEqual({ kind: "pass_santa", target_id: group.id, method: "pix" });

  await choose(card);
  await expect(offer.getByRole("alert")).toHaveCount(0);
  await buy.click();
  await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/cs_test_card");
  expect(bodies[1]).toEqual({ kind: "pass_santa", target_id: group.id, method: "card" });
});

test("the plans page offers Cartão or Pix next to the yearly button only", async ({ page }) => {
  const owner = await registerUser("plano-anual-pix");
  await loginQuick(page, owner);
  await stubPlan(page, FREE_ON);
  let chosen: unknown = null;
  await page.route("**/api/bff/billing/checkout", async (route) => {
    chosen = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_pix" }),
    });
  });
  await stubStripe(page);

  await page.goto("/plano");
  const monthly = page.getByRole("button", { name: "Assinar por mês · R$ 11,90" });
  const choice = page.getByRole("group", { name: "Plano anual: como pagar" });
  await ready(choice.getByRole("radio", { name: "Pix" }));
  // The passes below have their own choice; the Plus card has only the yearly one.
  await expect(page.getByRole("region", { name: "Wishly Plus" }).getByRole("radio")).toHaveCount(2);
  await expect(choice.getByRole("radio", { name: "Cartão" })).toBeChecked();
  await expect(choice.getByText("Renova sozinho a cada ano. Cancele quando quiser.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Assinar por ano · R$ 91,90" })).toBeVisible();
  await expect(page.getByText(/No Pix, o plano anual vale 12 meses/)).toBeVisible();

  await choose(choice.getByRole("radio", { name: "Pix" }));
  await expect(
    choice.getByText("Um pagamento para 12 meses, sem renovação automática."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Assinar por ano/ })).toHaveCount(0);
  await expect(monthly).toBeVisible();
  await page.getByRole("button", { name: "Pagar 1 ano por Pix · R$ 91,90" }).click();
  await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/cs_test_pix");
  expect(chosen).toEqual({ kind: "plus_yearly", method: "pix" });
});

test("the payment choice works from the keyboard", async ({ page }) => {
  const owner = await registerUser("plano-teclado");
  await loginQuick(page, owner);
  await stubPlan(page, FREE_ON);
  await page.goto("/plano");
  const monthly = page.getByRole("button", { name: "Assinar por mês · R$ 11,90" });
  const choice = page.getByRole("group", { name: "Plano anual: como pagar" });
  const card = choice.getByRole("radio", { name: "Cartão" });
  const pix = choice.getByRole("radio", { name: "Pix" });
  await ready(pix);
  await expect(monthly).toBeEnabled();

  // The monthly button comes right before the choice.
  await monthly.focus();
  await page.keyboard.press("Tab");
  await expect(card).toBeFocused();
  const ring = await card.evaluate(
    (el) => getComputedStyle(el.nextElementSibling as Element).boxShadow,
  );
  expect(ring, "the focused option shows a ring").not.toBe("none");

  await page.keyboard.press("ArrowRight");
  await expect(pix).toBeFocused();
  await expect(pix).toBeChecked();
  await expect(page.getByRole("button", { name: "Pagar 1 ano por Pix · R$ 91,90" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(card).toBeChecked();
  await expect(page.getByRole("button", { name: "Assinar por ano · R$ 91,90" })).toBeVisible();
});

test("a Pix year about to end shows the notice and no subscription to manage", async ({ page }) => {
  const owner = await registerUser("plano-pix-fim");
  await loginQuick(page, owner);
  await stubPlan(page, pixYearPlan(10));

  await page.goto("/plano");
  const notice = page.getByTestId("pix-year-notice");
  await expect(notice).toHaveText(/Seu Wishly Plus termina em .+\./);
  await expect(notice).toContainText("Ele foi pago por Pix e não renova sozinho.");
  await expect(notice.getByRole("link", { name: "Pagar mais um ano" })).toHaveCount(0);
  await expect(page.getByTestId("current-plan")).toHaveText(/sem renovação automática/);
  await expect(page.getByTestId("pix-year-first-charge")).toContainText(
    "a primeira cobrança só acontece em",
  );
  await expect(page.getByRole("button", { name: "Gerenciar assinatura" })).toHaveCount(0);
  const pix = page
    .getByRole("group", { name: "Plano anual: como pagar" })
    .getByRole("radio", { name: "Pix" });
  await ready(pix);
  await choose(pix);
  await expect(
    page.getByRole("button", { name: "Pagar mais 1 ano por Pix · R$ 91,90" }),
  ).toBeVisible();

  await page.goto("/configuracoes");
  const section = page.locator("#plano");
  await expect(section.getByTestId("plan-name")).toHaveText("Wishly Plus");
  await expect(section.getByTestId("pix-year-notice")).toBeVisible();
  await expect(section.getByRole("link", { name: "Pagar mais um ano" })).toHaveAttribute(
    "href",
    "/plano",
  );
  await expect(page.getByRole("button", { name: "Gerenciar assinatura" })).toHaveCount(0);
});

test("a Pix year far from its end says it does not renew, without the notice", async ({ page }) => {
  const owner = await registerUser("plano-pix-longe");
  await loginQuick(page, owner);
  await stubPlan(page, pixYearPlan(40));

  await page.goto("/configuracoes");
  const section = page.locator("#plano");
  await expect(section.getByText(/Ativo até .+, sem renovação automática\./)).toBeVisible();
  await expect(page.getByTestId("pix-year-notice")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Gerenciar assinatura" })).toHaveCount(0);

  await page.goto("/plano");
  await expect(page.getByTestId("current-plan")).toHaveText(/sem renovação automática/);
  await expect(page.getByTestId("pix-year-notice")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Gerenciar assinatura" })).toHaveCount(0);
});

test("an unpaid Pix says so and leads back to the group", async ({ page }) => {
  const owner = await registerUser("plano-pix-falhou");
  await loginQuick(page, owner);
  await page.route("**/api/bff/billing/sync", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        pending: false,
        failed: true,
        plan: FREE_ON,
        purchase: "pass_santa",
        target_id: "grupo_e2e",
        method: "pix",
      }),
    }),
  );
  await page.goto("/plano/obrigado?session_id=cs_test_failed");
  await expect(page.getByRole("heading", { name: "O Pix não foi pago" })).toBeVisible();
  await expect(
    page.getByText("O código Pix venceu ou o pagamento não foi concluído. Nada foi cobrado."),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Tentar de novo" })).toHaveAttribute(
    "href",
    "/amigo-secreto/grupo_e2e",
  );
});

test("a Pix still unpaid after the wait says how it ends", async ({ page }) => {
  const owner = await registerUser("plano-pix-espera");
  await loginQuick(page, owner);
  let syncs = 0;
  await page.route("**/api/bff/billing/sync", (route) => {
    syncs += 1;
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        pending: true,
        plan: null,
        purchase: "pass_santa",
        target_id: "grupo_e2e",
        method: "pix",
      }),
    });
  });
  // The page asks every 3 seconds, 20 times; the clock skips the waits.
  await page.clock.install();
  await page.goto("/plano/obrigado?session_id=cs_test_waiting");
  await expect(page.getByRole("heading", { name: "Confirmando o pagamento" })).toBeVisible();
  const pixText = page.getByText(/O Pix ainda não foi confirmado\./);
  await expect(async () => {
    if (!(await pixText.isVisible())) await page.clock.fastForward(3_000);
    await expect(pixText).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 50_000, intervals: [100] });
  expect(syncs).toBeGreaterThanOrEqual(20);
  await expect(page.getByRole("button", { name: "Verificar de novo" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Tentar de novo" })).toHaveAttribute(
    "href",
    "/amigo-secreto/grupo_e2e",
  );
});

test("the account menu offers Wishly Plus at the top to a free account", async ({ page }) => {
  const { owner } = await ownerWithList("plano-menu");
  await loginQuick(page, owner);
  await plansOn(page);
  await page.goto("/");
  const account = page.getByRole("button", { name: "Conta" }).first();
  await ready(account);
  await account.click();
  await expect(page.getByRole("menuitem").first()).toHaveText("Wishly Plus");
  await page.getByRole("menuitem", { name: "Wishly Plus" }).click();
  await expect(page).toHaveURL(/\/plano$/);
  await expect(page.getByRole("heading", { name: "Planos", level: 1 })).toBeVisible();
});

for (const [name, plan] of [
  ["with the plans off", null],
  ["to a Plus account", PLUS_PLAN],
] as const) {
  test(`the account menu does not offer Wishly Plus ${name}`, async ({ page }) => {
    const { owner } = await ownerWithList(plan ? "plano-menu-plus" : "plano-menu-off");
    await loginQuick(page, owner);
    if (plan) {
      await page.route("**/api/bff/me/plan", (route) =>
        route.fulfill({ contentType: "application/json", body: JSON.stringify(plan) }),
      );
    }
    // The menu decides from the plan: wait for it, or the item could still be on its way.
    const answered = page.waitForResponse("**/api/bff/me/plan");
    await page.goto("/");
    await answered;
    const account = page.getByRole("button", { name: "Conta" }).first();
    await ready(account);
    await account.click();
    await expect(page.getByRole("menuitem", { name: "Configurações" })).toBeVisible();
    await expect(page.getByRole("menuitem", { name: "Wishly Plus" })).toHaveCount(0);
  });
}

test("the list sidebar's account menu offers Wishly Plus too", async ({ page }) => {
  const { owner, list } = await ownerWithList("plano-menu-lateral");
  await loginQuick(page, owner);
  await plansOn(page);
  await page.goto(`/list/${list.id}`);

  // On phones the sidebar is a drawer behind the menu button; on wide screens it is always there.
  const drawerButton = page.getByRole("button", { name: "Listas", exact: true });
  const account = page.getByRole("button", { name: new RegExp(owner.email) });
  await expect(async () => {
    if (!(await account.isVisible()) && (await drawerButton.isVisible())) {
      await drawerButton.click({ timeout: 2_000 });
    }
    await expect(account).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await ready(account);
  await account.click();
  await expect(page.getByRole("menuitem").first()).toHaveText("Wishly Plus");
  await page.getByRole("menuitem", { name: "Wishly Plus" }).click();
  await expect(page).toHaveURL(/\/plano$/);
  await expect(page.getByRole("heading", { name: "Planos", level: 1 })).toBeVisible();
});

// Passes on /plano: a free account picks one of its lists or groups and pays there; the checkout
// asks the API to come back to /plano when the person gives up on Stripe (`back: "plano"`).

test("the plans page sells a list pass for a chosen list, and lists the live passes", async ({
  page,
}) => {
  const owner = await registerUser("plano-passe-pagina", "Olga");
  const wedding = await createList(owner, "Casamento");
  const shower = await createList(owner, "Chá de casa nova");
  await loginQuick(page, owner);
  await plansOn(page, {
    ...FREE_ON,
    passes: [{ kind: "list", target_id: shower.id, expires_at: "2027-12-04T12:00:00+00:00" }],
  });
  let chosen: unknown = null;
  await page.route("**/api/bff/billing/checkout", async (route) => {
    chosen = route.request().postDataJSON();
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_pass_page" }),
    });
  });
  await stubStripe(page);

  await page.goto("/plano");
  const card = page.getByRole("region", { name: "Passe de lista" });
  const picker = card.getByLabel("Lista", { exact: true });
  const buy = card.getByRole("button", { name: "Liberar lista · R$ 31,90" });
  await ready(buy);
  // The list that already has a pass is not offered again.
  await expect(picker.locator("option", { hasText: "Casamento" })).toHaveCount(1);
  await expect(picker.locator("option", { hasText: "Chá de casa nova" })).toHaveCount(0);
  await expect(card.getByRole("radio", { name: "Cartão" })).toBeChecked();

  const live = page.getByTestId("live-passes");
  await expect(live.getByRole("listitem")).toHaveCount(1);
  await expect(live).toContainText("Liberado até 4 de dezembro de 2027");
  await expect(live.getByRole("link", { name: "Chá de casa nova" })).toHaveAttribute(
    "href",
    `/list/${shower.id}`,
  );

  await picker.selectOption({ label: "Casamento" });
  await buy.click();
  await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/cs_test_pass_page");
  expect(chosen).toEqual({
    kind: "pass_list",
    target_id: wedding.id,
    method: "card",
    back: "plano",
  });
});

test("a group pass on the plans page by Pix, and a refused Pix leaves Cartão open", async ({
  page,
}) => {
  const owner = await registerUser("plano-passe-pagina-pix", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await plansOn(page);
  const bodies: unknown[] = [];
  await page.route("**/api/bff/billing/checkout", async (route) => {
    const body = route.request().postDataJSON() as { method?: string };
    bodies.push(body);
    await route.fulfill(
      body.method === "pix"
        ? {
            status: 409,
            contentType: "application/json",
            body: JSON.stringify({ detail: PIX_UNAVAILABLE }),
          }
        : {
            contentType: "application/json",
            body: JSON.stringify({ url: "https://checkout.stripe.com/c/pay/cs_test_group_page" }),
          },
    );
  });
  await stubStripe(page);

  await page.goto("/plano");
  const card = page.getByRole("region", { name: "Passe de amigo secreto" });
  const choice = card.getByRole("group", { name: "Passe de amigo secreto: como pagar" });
  const pix = choice.getByRole("radio", { name: "Pix" });
  const buy = card.getByRole("button", { name: "Liberar grupo · R$ 16,90" });
  await ready(pix);
  await expect(card.getByLabel("Grupo", { exact: true })).toHaveValue(group.id);

  await choose(pix);
  await expect(card.getByText("O código Pix vale por 1 hora.")).toBeVisible();
  await buy.click();
  await expect(card.getByRole("alert")).toHaveText(PIX_UNAVAILABLE);
  expect(bodies[0]).toEqual({
    kind: "pass_santa",
    target_id: group.id,
    method: "pix",
    back: "plano",
  });

  await choose(choice.getByRole("radio", { name: "Cartão" }));
  await expect(card.getByRole("alert")).toHaveCount(0);
  await buy.click();
  await expect(page).toHaveURL("https://checkout.stripe.com/c/pay/cs_test_group_page");
  expect(bodies[1]).toEqual({
    kind: "pass_santa",
    target_id: group.id,
    method: "card",
    back: "plano",
  });
});

test("a Plus account sees the passes and its live ones, without buying", async ({ page }) => {
  const owner = await registerUser("plano-passe-plus", "Olga");
  const group = await createSantaGroup(owner, ["Ana", "Bia", "Caio"]);
  await loginQuick(page, owner);
  await stubPlan(page, {
    ...PLUS_PLAN,
    passes: [
      { kind: "santa", target_id: group.id, expires_at: "2027-02-10T12:00:00+00:00" },
      { kind: "list", target_id: "lista-apagada", expires_at: "2027-12-04T12:00:00+00:00" },
    ],
  });

  await page.goto("/plano");
  const shop = page.getByTestId("pass-shop");
  await expect(shop.getByTestId("passes-plus")).toHaveText(
    "O Wishly Plus já tira esses limites de todas as suas listas e grupos.",
  );
  await expect(shop.getByRole("region", { name: "Passe de lista" })).toContainText("R$ 31,90");
  await expect(shop.getByRole("region", { name: "Passe de amigo secreto" })).toContainText(
    "R$ 16,90",
  );
  const live = shop.getByTestId("live-passes");
  await expect(live.getByRole("link", { name: "Família" })).toHaveAttribute(
    "href",
    `/amigo-secreto/${group.id}`,
  );
  await expect(live).toContainText("Liberado até 10 de fevereiro de 2027");
  // A pass whose list was deleted stays named, without a link.
  await expect(live.getByRole("listitem").filter({ hasText: "Lista excluída" })).toHaveCount(1);
  await expect(live.getByRole("link")).toHaveCount(1);
  await expect(shop.getByRole("button", { name: /^Liberar/ })).toHaveCount(0);
  await expect(shop.getByRole("combobox")).toHaveCount(0);
});

test("without a group or a pass offer, the plans page says what to do", async ({ page }) => {
  const owner = await registerUser("plano-passe-vazio", "Olga");
  await createList(owner, "Casamento");
  await loginQuick(page, owner);
  // Stripe sells Plus but not the passes yet.
  await stubPlan(page, FREE_ON, PLUS_OFFERS);

  await page.goto("/plano");
  const santa = page.getByRole("region", { name: "Passe de amigo secreto" });
  await expect(santa).toContainText("Nenhum amigo secreto seu para liberar agora.");
  await expect(santa.getByRole("link", { name: "Criar amigo secreto" })).toHaveAttribute(
    "href",
    "/amigo-secreto/novo",
  );
  const list = page.getByRole("region", { name: "Passe de lista" });
  await expect(list.getByRole("button", { name: "Liberar lista · R$ 31,90" })).toBeDisabled();
  await expect(list.getByText("O passe abre em breve.")).toBeVisible();
  await expect(page.getByTestId("live-passes")).toHaveCount(0);
});
