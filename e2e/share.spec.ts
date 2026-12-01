import { expect, test } from "@playwright/test";

import { addMember, createList, ownerWithList, registerUser } from "./support/api";
import { loginQuick, ready } from "./support/ui";

// Phase 5a: the page behind the manifest `share_target` and the bookmarklet.

test("the manifest declares the share target", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.share_target).toEqual({
    action: "/compartilhar",
    method: "GET",
    params: { title: "title", text: "text", url: "url" },
  });
});

test("a signed-out share goes through login and comes back with the link", async ({ page }) => {
  const user = await registerUser("compartilha");
  const shared = "/compartilhar?url=https%3A%2F%2Floja.example%2Ffone&title=Fone";
  await page.goto(shared);
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await loginQuick(page, user);
  await page.goto(shared);
  await expect(page.getByLabel("Link do produto")).toHaveValue("https://loja.example/fone");
});

test("the form arrives filled and only lists the account can edit are offered", async ({
  page,
}) => {
  const { owner, list } = await ownerWithList("destino");
  const viewerOnly = await createList(owner, "Só leitura");
  const member = await registerUser("membro", "Bia Membro");
  await addMember(owner, list.id, member, "editor");
  await addMember(owner, viewerOnly.id, member, "viewer");

  await loginQuick(page, member);
  await page.goto("/compartilhar?url=https%3A%2F%2Floja.example%2Ffone&title=Fone%20Bluetooth");
  const select = page.getByLabel("Lista", { exact: true });
  await expect(select).toBeVisible();
  await expect(select.locator("option")).toHaveText(["Minha lista", "Casa nova"]);
  await expect(page.getByLabel("Link do produto")).toHaveValue("https://loja.example/fone");
  await expect(page.getByLabel("Nome (opcional)")).toHaveValue("Fone Bluetooth");
});

test("a link sent only inside the text is found", async ({ page }) => {
  const { owner } = await ownerWithList("texto");
  await loginQuick(page, owner);
  await page.goto("/compartilhar?text=Olha%20isso%20https%3A%2F%2Floja.example%2Fcafe.");
  await expect(page.getByLabel("Link do produto")).toHaveValue("https://loja.example/cafe");
  await expect(page.getByLabel("Nome (opcional)")).toHaveValue("Olha isso");
});

test("saving sends the item to the chosen list and opens it", async ({ page }) => {
  const { owner, list } = await ownerWithList("salva");
  await loginQuick(page, owner);

  // The store is not reachable offline, so the create call is answered here.
  let sent: Record<string, unknown> | null = null;
  await page.route(`**/api/bff/lists/${list.id}/items`, async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    sent = route.request().postDataJSON() as Record<string, unknown>;
    return route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        id: "novo",
        list_id: list.id,
        url: sent.url,
        name: sent.name,
        status: "pending",
      }),
    });
  });

  await page.goto("/compartilhar?url=https%3A%2F%2Floja.example%2Ffone&title=Fone%20Novo");
  const link = page.getByLabel("Link do produto");
  await ready(link);
  await page.getByRole("button", { name: "Adicionar à lista" }).click();
  await expect(page).toHaveURL(new RegExp(`/list/${list.id}$`));
  expect(sent).toMatchObject({ url: "https://loja.example/fone", name: "Fone Novo" });
});

test("the bookmarklet, run on another page, opens the share page with that page's link", async ({
  page,
}) => {
  const { owner } = await ownerWithList("marcador");
  await loginQuick(page, owner);
  await page.goto("/compartilhar");
  await page.getByText("Atalho para o navegador").click();
  const code = await page.getByLabel("Código do atalho").inputValue();
  expect(code).toContain(`${new URL(page.url()).origin}/compartilhar?url=`);

  // Any page that is not the share page stands in for a store page.
  await page.goto("/configuracoes");
  const product = page.url();
  await page.evaluate(code.replace(/^javascript:/, ""));
  await expect(page).toHaveURL(/\/compartilhar\?url=/);
  await expect(page.getByLabel("Link do produto")).toHaveValue(product);
  await expect(page.getByLabel("Nome (opcional)")).not.toHaveValue("");
});

test("without a link the page explains what to do", async ({ page }) => {
  const { owner } = await ownerWithList("vazio");
  await loginQuick(page, owner);
  await page.goto("/compartilhar");
  await expect(page.getByText("Nenhum link chegou.")).toBeVisible();
});
