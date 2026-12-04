import assert from "node:assert/strict";
import test from "node:test";

import { cepDigits, formatCep, normalizeBrasilApi, normalizeViaCep } from "./cep.ts";
import { cpfDigits, formatCpf, isValidCpf } from "./cpf.ts";
import { assertLegalReady, legalPlaceholders } from "./legal.ts";
import {
  STRENGTH_LABELS,
  basicStrength,
  newPasswordError,
  passwordRules,
  shownStrength,
} from "./password-policy.ts";
import {
  EMPTY_SIGNUP,
  ageOn,
  signupBody,
  stepOfField,
  validateAddress,
  validatePersonal,
  validateSecurity,
  type SignupForm,
} from "./signup.ts";

const TODAY = new Date(Date.UTC(2026, 11, 3));

const FILLED: SignupForm = {
  ...EMPTY_SIGNUP,
  fullName: "Maria Souza",
  email: "Maria@Example.com ",
  birthDate: "1990-05-17",
  gender: "feminino",
  cpf: "529.982.247-25",
  postalCode: "01001-000",
  state: "SP",
  city: "São Paulo",
  district: "Sé",
  street: "Praça da Sé",
  number: "100",
  password: "Senha-Segura-42",
  confirm: "Senha-Segura-42",
  acceptTerms: true,
  acceptPrivacy: true,
};

test("CPF: check digits decide, and formatting follows the typing", () => {
  assert.equal(isValidCpf("529.982.247-25"), true);
  assert.equal(isValidCpf("11144477735"), true);
  for (const bad of ["", "123", "11111111111", "52998224724", "529982247250"]) {
    assert.equal(isValidCpf(bad), false, bad);
  }
  assert.equal(cpfDigits("529.982.247-25 99"), "52998224725");
  assert.equal(formatCpf("5299"), "529.9");
  assert.equal(formatCpf("52998224725"), "529.982.247-25");
});

test("CEP: digits, mask and both services' answers become one address", () => {
  assert.equal(cepDigits("01001-000999"), "01001000");
  assert.equal(formatCep("01001000"), "01001-000");
  assert.equal(formatCep("0100"), "0100");
  const expected = { state: "SP", city: "São Paulo", district: "Sé", street: "Praça da Sé" };
  assert.deepEqual(
    normalizeViaCep({ uf: "sp", localidade: "São Paulo", bairro: "Sé", logradouro: "Praça da Sé" }),
    expected,
  );
  assert.equal(normalizeViaCep({ erro: true }), null);
  assert.equal(normalizeViaCep({ erro: "true" }), null);
  assert.equal(normalizeViaCep("nope"), null);
  assert.deepEqual(
    normalizeBrasilApi({
      state: "SP",
      city: "São Paulo",
      neighborhood: "Sé",
      street: "Praça da Sé",
    }),
    expected,
  );
  assert.equal(normalizeBrasilApi({ state: "SP" }), null);
  // A town with a single CEP has no street or district in the answer; the rest still fills in.
  assert.deepEqual(
    normalizeViaCep({ uf: "MG", localidade: "Bom Jardim", bairro: "", logradouro: "" }),
    {
      state: "MG",
      city: "Bom Jardim",
      district: "",
      street: "",
    },
  );
});

test("new passwords follow the same rules as the API, with the same messages", () => {
  assert.equal(newPasswordError("curta1!"), "A senha precisa ter pelo menos 12 caracteres.");
  assert.equal(newPasswordError("Abcdefghi1!"), "A senha precisa ter pelo menos 12 caracteres.");
  assert.equal(newPasswordError("somente-letras"), "Use letras e números na senha.");
  assert.equal(newPasswordError("123456789012!"), "Use letras e números na senha.");
  assert.equal(
    newPasswordError("Abcdefghij12"),
    "Use pelo menos um caractere especial, como ! @ # $.",
  );
  assert.equal(newPasswordError("aaaaaaaaaa1!"), "Essa senha é muito comum. Escolha outra.");
  for (const password of ["Abcdefgh 123", "Abcdefghij1#", "Abcdefghij1€", "Abcdefghij1_"]) {
    assert.equal(newPasswordError(password), null, password);
  }
  assert.equal(newPasswordError("x".repeat(201)), "A senha é longa demais.");
  assert.equal(
    newPasswordError("mariasouza2026!", "mariasouza@example.com"),
    "A senha não pode conter o seu e-mail.",
  );
  assert.equal(newPasswordError("Senha-Segura-42", "maria@example.com"), null);
  assert.deepEqual(
    passwordRules("curta1").map((rule) => [rule.id, rule.ok]),
    [
      ["length", false],
      ["mix", true],
      ["special", false],
      ["common", true],
    ],
  );
});

test("the strength meter never rates a refused password above 'Fraca'", () => {
  assert.equal(STRENGTH_LABELS[shownStrength("senha12345", 4)], "Fraca");
  assert.equal(STRENGTH_LABELS[shownStrength("Abcdefghij12", 4)], "Fraca");
  assert.equal(shownStrength("", 4), 0);
  assert.ok(shownStrength("Senha-Segura-42", 4) >= 2);
  assert.ok(shownStrength("Senha-Segura-42", null) >= 2);
  assert.ok(basicStrength("Senha-Segura-42") >= 2);
  assert.equal(shownStrength("Senha-Segura-42", 0), 2);
});

test("age is counted on the birthday and impossible dates are refused", () => {
  assert.equal(ageOn("2013-12-03", TODAY), 13);
  assert.equal(ageOn("2013-12-04", TODAY), 12);
  assert.equal(ageOn("2026-02-30", TODAY), null);
  assert.equal(ageOn("17/05/1990", TODAY), null);
});

test("step 1 asks for the personal data, and the CPF only for Brazil", () => {
  assert.deepEqual(validatePersonal(FILLED, TODAY), {});
  const errors = validatePersonal(
    { ...EMPTY_SIGNUP, fullName: "Maria", email: "x", birthDate: "2020-01-01" },
    TODAY,
  );
  assert.deepEqual(Object.keys(errors).sort(), ["birthDate", "cpf", "email", "fullName", "gender"]);
  assert.equal(errors.fullName, "Informe nome e sobrenome.");
  assert.equal(errors.birthDate, "É preciso ter pelo menos 13 anos para criar uma conta.");
  assert.equal(
    validatePersonal({ ...FILLED, birthDate: "1899-12-31" }, TODAY).birthDate,
    "Informe uma data de nascimento válida.",
  );
  assert.equal(
    validatePersonal({ ...FILLED, birthDate: "2027-01-01" }, TODAY).birthDate,
    "Informe uma data de nascimento válida.",
  );
  assert.deepEqual(validatePersonal({ ...FILLED, country: "PT", cpf: "" }, TODAY), {});
});

test("step 2 checks the CEP and the state for Brazil and takes free text elsewhere", () => {
  assert.deepEqual(validateAddress(FILLED), {});
  const empty = validateAddress({
    ...FILLED,
    postalCode: "123",
    state: "",
    district: "",
    city: "",
    street: "",
    number: "",
  });
  assert.deepEqual(Object.keys(empty).sort(), [
    "city",
    "district",
    "number",
    "postalCode",
    "state",
    "street",
  ]);
  assert.equal(empty.postalCode, "Informe um CEP com 8 números.");
  const abroad = {
    ...FILLED,
    country: "PT",
    postalCode: "1000-001",
    state: "Lisboa",
    district: "",
  };
  assert.deepEqual(validateAddress(abroad), {});
  assert.equal(validateAddress({ ...abroad, state: "" }).state, "Informe o estado ou a região.");
});

test("step 3 checks the password, the confirmation and both acceptances", () => {
  assert.deepEqual(validateSecurity(FILLED), {});
  const errors = validateSecurity({
    ...FILLED,
    password: "curta1",
    confirm: "outra",
    acceptTerms: false,
    acceptPrivacy: false,
  });
  assert.equal(errors.password, "A senha precisa ter pelo menos 12 caracteres.");
  assert.equal(errors.confirm, "As senhas não são iguais.");
  assert.equal(errors.acceptTerms, "Aceite os Termos de Uso para continuar.");
  assert.equal(errors.acceptPrivacy, "Aceite a Política de Privacidade para continuar.");
  assert.equal(validateSecurity({ ...FILLED, confirm: "" }).confirm, "Repita a senha.");
});

test("the request body is what the API expects, with a Brazilian or a foreign address", () => {
  const body = signupBody(FILLED);
  assert.equal(body.email, "maria@example.com");
  assert.equal(body.cpf, "52998224725");
  assert.equal(body.postal_code, "01001000");
  assert.equal(body.complement, null);
  assert.equal(body.accept_terms, true);
  assert.equal("confirm" in body, false);
  const abroad = signupBody({ ...FILLED, country: "PT", postalCode: " 1000-001 ", district: "" });
  assert.equal(abroad.cpf, null);
  assert.equal(abroad.postal_code, "1000-001");
  assert.equal(abroad.district, null);
});

test("a server error sends the person back to the step that holds the field", () => {
  assert.equal(stepOfField("cpf"), 0);
  assert.equal(stepOfField("email"), 0);
  assert.equal(stepOfField("postalCode"), 1);
  assert.equal(stepOfField("number"), 1);
  assert.equal(stepOfField("password"), 2);
  assert.equal(stepOfField("acceptPrivacy"), 2);
});

test("the legal texts cannot ship to production with a placeholder left", () => {
  const draft = { controller: "[PREENCHER: nome]", contactEmail: "a@b.com", forum: "São Paulo/SP" };
  const ready = { controller: "Wishly Ltda", contactEmail: "a@b.com", forum: "São Paulo/SP" };
  assert.equal(legalPlaceholders(draft).length, 1);
  assert.equal(legalPlaceholders(ready).length, 0);
  assert.throws(() => assertLegalReady("production", draft), /PREENCHER/);
  assert.doesNotThrow(() => assertLegalReady("preview", draft));
  assert.doesNotThrow(() => assertLegalReady(undefined, draft));
  // The details in lib/legal.ts are filled in, so a production build goes through.
  assert.equal(legalPlaceholders().length, 0);
  assert.doesNotThrow(() => assertLegalReady("production"));
});
