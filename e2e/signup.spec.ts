import { expect, test } from "@playwright/test";

import {
  PASSWORD,
  lastCode,
  newCpf,
  ownerWithList,
  registerUser,
  roleInviteCode,
  signUpPending,
  unique,
} from "./support/api";
import {
  codeBox,
  fillAddressFromCep,
  fillPersonal,
  fillSecurity,
  next,
  openSignup,
} from "./support/signup";
import { ready } from "./support/ui";
import { TERMS_VERSION } from "../lib/legal.ts";

test("signing up in three steps, confirming the e-mail and landing on the lists", async ({
  page,
}) => {
  const email = `${unique("nova")}@example.com`;
  await openSignup(page);
  await expect(page.getByRole("heading", { name: "Crie a sua conta" })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "1");

  await fillPersonal(page, { email, cpf: newCpf() });
  await next(page);
  await expect(page.getByRole("heading", { name: "Endereço", level: 2 })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");

  // Typing the CEP fills the address; every field can still be corrected.
  await fillAddressFromCep(page);
  await expect(page.getByLabel("Estado")).toHaveValue("SP");
  await expect(page.getByLabel("Cidade")).toHaveValue("São Paulo");
  await expect(page.getByLabel("Bairro")).toHaveValue("Sé");
  await next(page);

  await expect(page.getByRole("heading", { name: "Segurança", level: 2 })).toBeVisible();
  await fillSecurity(page);
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page).toHaveURL(/\/confirmar-email/);
  await expect(page.getByRole("heading", { name: "Confirme o seu e-mail" })).toBeVisible();
  await expect(page.getByText(/n\*\*\*@e\*\*\*\.com/)).toBeVisible();
  // Until the code is typed, nothing private opens (`/` is the landing page without a session).
  await page.goto("/configuracoes");
  await expect(page).toHaveURL(/\/entrar/);

  await page.goto("/confirmar-email");
  await ready(codeBox(page));
  await codeBox(page).fill(lastCode(email));
  await expect(page.getByRole("heading", { name: "Suas listas" })).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
});

test("each step names what is wrong and keeps the person on that step", async ({ page }) => {
  await openSignup(page);
  await next(page);
  for (const message of [
    "Informe o seu nome completo.",
    "Informe um e-mail válido.",
    "Informe a data de nascimento.",
    "Escolha uma opção de gênero.",
    "Informe um CPF válido.",
  ]) {
    await expect(page.getByText(message)).toBeVisible();
  }
  await expect(page.getByRole("heading", { name: "Dados pessoais", level: 2 })).toBeVisible();

  await page.getByLabel("Nome completo").fill("Maria Souza");
  await page.getByLabel("E-mail").fill("maria@example.com");
  await page.getByLabel("Data de nascimento").fill("2020-01-01");
  await page.locator("label", { hasText: "Feminino" }).click();
  await page.getByLabel("CPF").fill("111.111.111-11");
  await next(page);
  await expect(
    page.getByText("É preciso ter pelo menos 13 anos para criar uma conta."),
  ).toBeVisible();
  await expect(page.getByText("Informe um CPF válido.")).toBeVisible();

  // The CPF is typed with its dots and dash, whatever the person types.
  await page.getByLabel("CPF").fill("52998224725");
  await expect(page.getByLabel("CPF")).toHaveValue("529.982.247-25");
  await page.getByLabel("Data de nascimento").fill("1990-05-17");
  await next(page);
  await expect(page.getByRole("heading", { name: "Endereço", level: 2 })).toBeVisible();
  await next(page);
  await expect(page.getByText("Informe um CEP com 8 números.")).toBeVisible();
  await expect(page.getByText("Escolha o estado.")).toBeVisible();
  await expect(page.getByText("Informe a rua.")).toBeVisible();
});

test("the CEP lookup falls back to a second service, and a failed lookup never blocks typing", async ({
  page,
}) => {
  await openSignup(page);
  await fillPersonal(page, { email: `${unique("cep")}@example.com`, cpf: newCpf() });
  await next(page);

  await page.getByLabel("CEP").fill("22222222"); // unknown to the first service, known to the second
  await expect(page.getByLabel("Cidade")).toHaveValue("Rio de Janeiro");
  await expect(page.getByLabel("Estado")).toHaveValue("RJ");

  await page.getByLabel("CEP").fill("99999999");
  await expect(
    page.getByText("CEP não encontrado. Confira os números ou preencha o endereço."),
  ).toBeVisible();
  await page.getByLabel("Cidade").fill("Cidade Pequena");

  await page.getByLabel("CEP").fill("55555555");
  await expect(
    page.getByText("Não foi possível buscar o CEP agora. Preencha o endereço."),
  ).toBeVisible();
  await page.getByLabel("Estado").selectOption("MG");
  await page.getByLabel("Bairro").fill("Centro");
  await page.getByLabel("Rua").fill("Rua das Flores");
  await page.getByLabel("Número").fill("12");
  await next(page);
  await expect(page.getByRole("heading", { name: "Segurança", level: 2 })).toBeVisible();
});

test("the password step shows the rules, the strength and the confirmation check", async ({
  page,
}) => {
  await openSignup(page);
  await fillPersonal(page, { email: `${unique("senha")}@example.com`, cpf: newCpf() });
  await next(page);
  await fillAddressFromCep(page);
  await next(page);

  const password = page.getByLabel("Senha", { exact: true });
  await password.fill("aaaaaaaaaa1!");
  await expect(page.getByText("Fraca", { exact: true })).toBeVisible();
  await expect(page.getByText(/Pelo menos 12 caracteres.*atendido/)).toBeVisible();
  await expect(page.getByText(/Um caractere especial.*atendido/)).toBeVisible();
  await expect(page.getByText(/Não ser uma senha comum.*pendente/)).toBeVisible();
  await password.fill("Abcdefghij12");
  await expect(page.getByText(/Um caractere especial.*pendente/)).toBeVisible();
  await password.fill(PASSWORD);
  await expect(page.getByText(/^(Razoável|Boa|Forte)$/)).toBeVisible();

  // Show and hide.
  await expect(password).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Mostrar senha" }).first().click();
  await expect(password).toHaveAttribute("type", "text");

  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("Repita a senha.")).toBeVisible();
  await expect(page.getByText("Aceite os Termos de Uso para continuar.")).toBeVisible();
  await expect(page.getByText("Aceite a Política de Privacidade para continuar.")).toBeVisible();

  await page.getByLabel("Confirmar senha").fill("outra-coisa-9");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByText("As senhas não são iguais.")).toBeVisible();
  await expect(page).toHaveURL(/\/cadastro/);
});

test("a foreign address needs no CPF and takes free text", async ({ page }) => {
  const email = `${unique("fora")}@example.com`;
  await openSignup(page);
  await page.getByLabel("País").selectOption("PT");
  await expect(page.getByLabel("CPF")).toHaveCount(0);
  await fillPersonal(page, { email });
  await next(page);

  await expect(page.getByLabel("Código postal")).toBeVisible();
  await page.getByLabel("Código postal").fill("1000-001");
  await page.getByLabel("Estado ou região").fill("Lisboa");
  await page.getByLabel("Cidade").fill("Lisboa");
  await page.getByLabel("Rua").fill("Rua Augusta");
  await page.getByLabel("Número").fill("10");
  await next(page);
  await fillSecurity(page);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/confirmar-email/);
});

test("an e-mail or CPF that already has an account sends the person back to fix it", async ({
  page,
}) => {
  const taken = await registerUser("ocupado");
  await openSignup(page);
  await fillPersonal(page, { email: taken.email, cpf: newCpf() });
  await next(page);
  await fillAddressFromCep(page);
  await next(page);
  await fillSecurity(page);
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByRole("heading", { name: "Dados pessoais", level: 2 })).toBeVisible();
  await expect(page.getByText("Este e-mail já tem uma conta.")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeFocused();
});

test("the invite link survives sign-up and confirmation", async ({ page }) => {
  const { owner, list } = await ownerWithList("convite-cadastro");
  const code = await roleInviteCode(owner, list.id, "viewer");
  const email = `${unique("convidado")}@example.com`;

  await page.goto(`/c/${code}`);
  await page.getByRole("link", { name: "Entrar ou criar conta" }).click();
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await page.getByRole("link", { name: "Criar uma conta" }).click();
  await expect(page).toHaveURL(/\/cadastro\?next=/);
  await ready(page.getByLabel("Nome completo"));

  await fillPersonal(page, { email, cpf: newCpf() });
  await next(page);
  await fillAddressFromCep(page);
  await next(page);
  await fillSecurity(page);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/confirmar-email\?next=/);

  await ready(codeBox(page));
  await codeBox(page).fill(lastCode(email));
  await expect(page).toHaveURL(new RegExp(`/c/${code}$`));
  await expect(page.getByRole("button", { name: "Aceitar convite" })).toBeVisible();
});

test("the legal pages are public and linked from the sign-up", async ({ page, context }) => {
  await openSignup(page);
  await fillPersonal(page, { email: `${unique("legal")}@example.com`, cpf: newCpf() });
  await next(page);
  await fillAddressFromCep(page);
  await next(page);

  const [terms] = await Promise.all([
    context.waitForEvent("page"),
    page.getByRole("link", { name: "Termos de Uso" }).click(),
  ]);
  await expect(terms).toHaveURL(/\/termos$/);
  await expect(terms.getByRole("heading", { name: "Termos de Uso", level: 1 })).toBeVisible();
  await expect(terms.getByText(`Versão ${TERMS_VERSION}`, { exact: false })).toBeVisible();
  // Unfinished texts say so on the page, and cannot reach production (lib/legal.ts).
  await expect(terms.getByText(/Rascunho para revisão/)).toBeVisible();
  await terms.close();
  // The form is still there, with what was typed.
  await expect(page.getByRole("heading", { name: "Segurança", level: 2 })).toBeVisible();

  await page.goto("/privacidade");
  await expect(
    page.getByRole("heading", { name: "Política de Privacidade", level: 1 }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /Seus direitos/ })).toBeVisible();
});

test("someone who is signed in is sent away from the sign-up pages", async ({ page }) => {
  const user = await registerUser("logada");
  const login = await page.request.post("/api/auth/login", {
    data: { email: user.email, password: PASSWORD },
  });
  expect(login.ok()).toBeTruthy();
  for (const path of ["/cadastro", "/entrar", "/esqueci-senha", "/confirmar-email"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/);
  }
});

test("a sign-up that is not confirmed cannot be used to sign in", async ({ page }) => {
  const pending = await signUpPending("naoconfirmou");
  const response = await page.request.post("/api/auth/login", {
    data: { email: pending.email, password: PASSWORD },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).code).toBe("email_not_verified");
  await page.goto("/configuracoes");
  await expect(page).toHaveURL(/\/entrar/);
});
