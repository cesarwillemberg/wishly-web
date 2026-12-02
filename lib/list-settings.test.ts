import assert from "node:assert/strict";
import test from "node:test";

import { allowedBackendPath } from "./bff-path.ts";
import { parseList } from "./domain.ts";
import {
  budgetInputText,
  buildSettingsBody,
  parseBudgetInput,
  parseListName,
} from "./list-settings.ts";

test("the list name collapses spaces and is required", () => {
  assert.deepEqual(parseListName("  Casa   nova "), { ok: true, value: "Casa nova" });
  assert.deepEqual(parseListName(""), { ok: false, message: "Informe um nome." });
  assert.deepEqual(parseListName("   "), { ok: false, message: "Informe um nome." });
});

test("the list name accepts 160 characters and refuses 161", () => {
  assert.deepEqual(parseListName("a".repeat(160)), { ok: true, value: "a".repeat(160) });
  assert.deepEqual(parseListName("a".repeat(161)), {
    ok: false,
    message: "O nome pode ter no máximo 160 caracteres.",
  });
});

test("the budget accepts Brazilian and plain numbers, and empty clears it", () => {
  assert.deepEqual(parseBudgetInput("1.299,90"), { ok: true, value: 1299.9 });
  assert.deepEqual(parseBudgetInput("1500"), { ok: true, value: 1500 });
  assert.deepEqual(parseBudgetInput("  "), { ok: true, value: null });
  assert.deepEqual(parseBudgetInput("0"), { ok: true, value: 0 });
});

test("the budget rejects text and values the API would refuse", () => {
  const invalid = { ok: false, message: "Informe um orçamento válido." };
  assert.deepEqual(parseBudgetInput("abc"), invalid);
  assert.deepEqual(parseBudgetInput("100000001"), invalid);
  assert.deepEqual(parseBudgetInput("100.000.000,00"), { ok: true, value: 100000000 });
});

test("the budget field shows the saved value the way people type it", () => {
  assert.equal(budgetInputText(null), "");
  assert.equal(budgetInputText(1299.9), "1299,90");
  assert.equal(budgetInputText(500), "500,00");
});

test("the settings body carries budget, currency and the two reservation switches", () => {
  assert.deepEqual(
    buildSettingsBody({
      budgetText: "2.500,00",
      currency: "USD",
      reservationsEnabled: true,
      showReservations: false,
    }),
    {
      ok: true,
      body: {
        budget: 2500,
        budget_currency: "USD",
        reservations_enabled: true,
        show_reservations: false,
      },
    },
  );
  assert.deepEqual(
    buildSettingsBody({
      budgetText: "",
      currency: "BRL",
      reservationsEnabled: false,
      showReservations: true,
    }),
    {
      ok: true,
      body: {
        budget: null,
        budget_currency: "BRL",
        reservations_enabled: false,
        show_reservations: true,
      },
    },
  );
  assert.deepEqual(
    buildSettingsBody({
      budgetText: "x",
      currency: "BRL",
      reservationsEnabled: true,
      showReservations: false,
    }),
    { ok: false, message: "Informe um orçamento válido." },
  );
});

test("an unknown currency falls back to BRL", () => {
  const result = buildSettingsBody({
    budgetText: "10",
    currency: "XXX",
    reservationsEnabled: true,
    showReservations: false,
  });
  assert.equal(result.ok && result.body.budget_currency, "BRL");
});

test("lists keep the reservation switches; reservations default to on, owner view to off", () => {
  const list = parseList({
    id: "l1",
    name: "Casa",
    reservations_enabled: false,
    show_reservations: true,
  });
  assert.equal(list?.reservationsEnabled, false);
  assert.equal(list?.showReservations, true);
  const bare = parseList({ id: "l2", name: "Viagem" });
  assert.equal(bare?.reservationsEnabled, true);
  assert.equal(bare?.showReservations, false);
});

test("the browser may change one list's settings and nothing deeper", () => {
  assert.equal(allowedBackendPath(["lists", "l1", "settings"]), "lists/l1/settings");
  assert.equal(allowedBackendPath(["lists", "l1", "settings", "x"]), null);
});
