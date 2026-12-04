import { expect, test, type Page } from "@playwright/test";

import {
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
  await expect(page.getByRole("button", { name: "Assinar por mês" })).toHaveCount(0);
});
