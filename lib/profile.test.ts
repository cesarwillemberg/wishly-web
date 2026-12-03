import assert from "node:assert/strict";
import test from "node:test";

import { formatBirthDate, joinList, missingProfile, parseProfile } from "./profile.ts";

const FULL = {
  email: "maria@example.com",
  email_verified: true,
  pending_email: null,
  display_name: "Maria",
  full_name: "Maria Souza",
  birth_date: "1990-05-17",
  gender: "feminino",
  cpf_masked: "***.982.247-**",
  address: {
    country: "BR",
    postal_code: "01001-000",
    state: "SP",
    city: "São Paulo",
    district: "Sé",
    street: "Praça da Sé",
    number: "100",
    complement: null,
  },
  profile_complete: true,
};

test("the profile keeps the masked CPF and reads the address", () => {
  const profile = parseProfile(FULL)!;
  assert.equal(profile.cpfMasked, "***.982.247-**");
  assert.equal(profile.address?.postalCode, "01001-000");
  assert.equal(profile.address?.complement, null);
  assert.equal(profile.profileComplete, true);
  assert.deepEqual(missingProfile(profile), []);
});

test("an address missing a required part is treated as no address", () => {
  const profile = parseProfile({ ...FULL, address: { ...FULL.address, street: "" } })!;
  assert.equal(profile.address, null);
  assert.deepEqual(missingProfile(profile), ["endereço"]);
});

test("an old account is asked for everything the sign-up now collects", () => {
  const profile = parseProfile({
    email: "antiga@example.com",
    display_name: null,
    full_name: null,
    birth_date: null,
    gender: null,
    cpf_masked: null,
    address: null,
    profile_complete: false,
  })!;
  assert.deepEqual(missingProfile(profile), [
    "nome completo",
    "data de nascimento",
    "gênero",
    "CPF",
    "endereço",
  ]);
});

test("a foreign address does not ask for a CPF", () => {
  const profile = parseProfile({
    ...FULL,
    cpf_masked: null,
    address: { ...FULL.address, country: "PT", postal_code: "1000-001" },
  })!;
  assert.deepEqual(missingProfile(profile), []);
});

test("dates and lists read the way a person says them", () => {
  assert.equal(formatBirthDate("1990-05-17"), "17/05/1990");
  assert.equal(formatBirthDate("sem data"), "sem data");
  assert.equal(joinList(["CPF"]), "CPF");
  assert.equal(joinList(["nome completo", "CPF"]), "nome completo e CPF");
  assert.equal(joinList(["nome completo", "CPF", "endereço"]), "nome completo, CPF e endereço");
  assert.equal(parseProfile("nope"), null);
  assert.equal(parseProfile({ full_name: "sem e-mail" }), null);
});
