import { expect, type Page } from "@playwright/test";

import { PASSWORD } from "./api";
import { ready } from "./ui";

export type SignupData = {
  email: string;
  fullName?: string;
  birthDate?: string;
  gender?: "Feminino" | "Masculino" | "Outro";
  cpf?: string;
  password?: string;
};

/** Opens the sign-up and waits until React is attached, so the first keystrokes are not lost. */
export async function openSignup(page: Page, path = "/cadastro") {
  await page.goto(path);
  await ready(page.getByLabel("Nome completo"));
}

/** Step 1. Leaves the CPF alone when the country is not Brazil (the field is not there). */
export async function fillPersonal(page: Page, data: SignupData) {
  await page.getByLabel("Nome completo").fill(data.fullName ?? "Maria Souza");
  // By id: after a client-side move the sign-in form can still be in the page, hidden, with its own "E-mail".
  await page.locator("#signup-email").fill(data.email);
  await page.getByLabel("Data de nascimento").fill(data.birthDate ?? "1990-05-17");
  await page.locator("label", { hasText: data.gender ?? "Feminino" }).click();
  if (data.cpf !== undefined) await page.getByLabel("CPF").fill(data.cpf);
}

export async function next(page: Page) {
  await page.getByRole("button", { name: "Continuar" }).click();
}

/** Step 2 for a Brazilian address, by typing the CEP and letting the lookup fill the rest. */
export async function fillAddressFromCep(page: Page, cep = "01001000") {
  await page.getByLabel("CEP").fill(cep);
  await expect(page.getByLabel("Rua")).toHaveValue("Praça da Sé");
  await page.getByLabel("Número").fill("100");
}

/** Step 3: password, confirmation and both acceptances. Does not press "Criar conta". */
export async function fillSecurity(page: Page, password = PASSWORD) {
  await page.locator("#signup-password").fill(password);
  await page.locator("#signup-confirm").fill(password);
  await page.getByLabel(/Li e aceito os Termos de Uso/).check();
  await page.getByLabel(/Li e aceito a Política de Privacidade/).check();
}

export function codeBox(page: Page) {
  return page.getByLabel("Código de 6 números");
}
