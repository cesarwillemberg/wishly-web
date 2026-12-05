import assert from "node:assert/strict";
import test from "node:test";

import type { ListRole } from "./domain.ts";
import { HOME_LISTS, homeLists, listSearchKey, searchLists, splitLists } from "./lists.ts";

type Sample = { name: string; role: ListRole; collaborative?: boolean };

const list = (name: string, role: ListRole = "owner", collaborative = false): Sample => ({
  name,
  role,
  collaborative,
});

test("the home page shows the first six lists in the API's order", () => {
  const all = ["a", "b", "c", "d", "e", "f", "g"].map((name) => list(name));
  assert.equal(HOME_LISTS, 6);
  assert.deepEqual(
    homeLists(all).map((entry) => entry.name),
    ["a", "b", "c", "d", "e", "f"],
  );
  assert.deepEqual(homeLists(all.slice(0, 3)), all.slice(0, 3));
  assert.deepEqual(homeLists([]), []);
});

test("the search key drops accents, case and extra spaces", () => {
  assert.equal(listSearchKey("  Chá   de  BEBÊ "), "cha de bebe");
  assert.equal(listSearchKey("Ação"), "acao");
});

test("searching ignores accents and case and keeps the order", () => {
  const all = [list("Chá de bebê"), list("Natal"), list("Chácara")];
  assert.deepEqual(
    searchLists(all, "cha").map((entry) => entry.name),
    ["Chá de bebê", "Chácara"],
  );
  assert.deepEqual(
    searchLists(all, "CHÁ").map((entry) => entry.name),
    ["Chá de bebê", "Chácara"],
  );
  assert.deepEqual(
    searchLists(all, "  de   bebe ").map((entry) => entry.name),
    ["Chá de bebê"],
  );
  assert.deepEqual(searchLists(all, "viagem"), []);
});

test("an empty search keeps every list", () => {
  const all = [list("Natal"), list("Casa")];
  assert.deepEqual(searchLists(all, ""), all);
  assert.deepEqual(searchLists(all, "   "), all);
});

test("own lists stay in Minhas listas even when shared; others go to Compartilhadas comigo", () => {
  const own = list("Minha lista");
  const ownShared = list("Casa nova", "owner", true);
  const editing = list("Da Ana", "editor", true);
  const viewing = list("Do Bruno", "viewer", true);
  const { mine, shared } = splitLists([own, editing, ownShared, viewing]);
  assert.deepEqual(mine, [own, ownShared]);
  assert.deepEqual(shared, [editing, viewing]);
});
