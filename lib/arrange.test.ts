import assert from "node:assert/strict";
import test from "node:test";

import { arrangeItems, buildGroups, canReorder, idsAfterMove } from "./arrange.ts";

function item(partial: { id: string; name: string } & Record<string, unknown>) {
  return {
    url: "",
    imageUrl: null,
    price: null,
    currency: null,
    store: null,
    status: "ok",
    message: null,
    listId: "list",
    categoryId: null,
    purchased: false,
    reserved: false,
    reservedLabel: null,
    reservedByMe: false,
    reservedById: null,
    reservedByHasAvatar: false,
    reservedByAvatarAt: null,
    addedByLabel: null,
    addedById: null,
    addedByHasAvatar: false,
    addedByAvatarAt: null,
    priority: "quero",
    position: 0,
    note: null,
    color: null,
    sizeLabel: null,
    voltage: null,
    quantity: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    ...partial,
  };
}

test("manual order follows position and reorder is blocked while searching", () => {
  const items = [
    item({ id: "b", name: "B", position: 2 }),
    item({ id: "a", name: "A", position: 1, priority: "muito" }),
  ];
  assert.deepEqual(
    arrangeItems(items, { query: "", priority: "todas", sort: "manual", hidePurchased: false }).map(
      (entry) => entry.id,
    ),
    ["a", "b"],
  );
  assert.equal(
    canReorder({
      canEdit: true,
      sort: "manual",
      query: "a",
      priority: "todas",
      hidePurchased: false,
    }),
    false,
  );
  assert.equal(
    arrangeItems(items, { query: "", priority: "muito", sort: "manual", hidePurchased: false })
      .length,
    1,
  );
});

test("moves a card inside its category and keeps the other category first", () => {
  const items = [
    item({ id: "c1", name: "C1", categoryId: "cat", position: 0 }),
    item({ id: "c2", name: "C2", categoryId: "cat", position: 1 }),
    item({ id: "loose", name: "Loose", position: 0 }),
  ];
  assert.deepEqual(idsAfterMove(items, [{ id: "cat", name: "Casa", position: 0 }], "cat", 0, 1), [
    "c2",
    "c1",
    "loose",
  ]);
});

const pcCategories = [
  { id: "perifericos", name: "Periféricos", position: 0, parentId: null },
  { id: "mouse", name: "Mouse", position: 1, parentId: "perifericos" },
  { id: "teclado", name: "Teclado", position: 2, parentId: "perifericos" },
  { id: "gamer", name: "Gamer", position: 3, parentId: "mouse" },
  { id: "casa", name: "Casa", position: 4, parentId: null },
];

const pcItems = [
  item({ id: "kit", name: "Kit", categoryId: "perifericos", price: 100, currency: "BRL" }),
  item({ id: "m1", name: "Mouse", categoryId: "mouse", price: 50, currency: "BRL" }),
  item({ id: "g1", name: "G Pro", categoryId: "gamer", price: 300, currency: "BRL" }),
  item({ id: "t1", name: "Teclado", categoryId: "teclado", price: 200, currency: "BRL" }),
  item({ id: "loose", name: "Solto" }),
  item({ id: "lost", name: "Perdido", categoryId: "apagada" }),
];

test("groups follow the tree and parents count every subcategory", () => {
  const groups = buildGroups(pcCategories, pcItems);
  assert.deepEqual(
    groups.map((group) => [group.id, group.depth, group.items.map((entry) => entry.id)]),
    [
      ["perifericos", 0, ["kit"]],
      ["mouse", 1, ["m1"]],
      ["gamer", 2, ["g1"]],
      ["teclado", 1, ["t1"]],
      ["casa", 0, []],
      [null, 0, ["loose", "lost"]],
    ],
  );
  const parent = groups[0];
  assert.deepEqual(
    parent.allItems.map((entry) => entry.id),
    ["kit", "m1", "g1", "t1"],
  );
  assert.equal(parent.hasChildren, true);
  assert.deepEqual(groups[2].ancestorIds, ["perifericos", "mouse"]);
  assert.equal(groups[4].hasChildren, false);
});

test("filtering by a subtree starts its depth at zero", () => {
  const groups = buildGroups(pcCategories, pcItems, new Set(["mouse", "gamer"]));
  assert.deepEqual(
    groups.map((group) => [group.id, group.depth, group.ancestorIds, group.hasChildren]),
    [
      ["mouse", 0, [], true],
      ["gamer", 1, ["mouse"], false],
    ],
  );
  assert.deepEqual(
    groups[0].allItems.map((entry) => entry.id),
    ["m1", "g1"],
  );
  assert.deepEqual(
    buildGroups(pcCategories, pcItems, new Set([""])).map((group) => group.id),
    [null],
  );
  assert.deepEqual(buildGroups(pcCategories, pcItems, new Set(["apagada"])), []);
  assert.equal(buildGroups(pcCategories, pcItems, new Set()).length, 6);
});

test("an unticked subcategory leaves its parent's sections and totals", () => {
  const groups = buildGroups(pcCategories, pcItems, new Set(["perifericos", "teclado", "gamer"]));
  assert.deepEqual(
    groups.map((group) => [group.id, group.depth, group.ancestorIds]),
    [
      ["perifericos", 0, []],
      // "Mouse" is unticked, so "Gamer" nests right under "Periféricos".
      ["gamer", 1, ["perifericos"]],
      ["teclado", 1, ["perifericos"]],
    ],
  );
  assert.deepEqual(
    groups[0].allItems.map((entry) => entry.id),
    ["kit", "g1", "t1"],
  );
});

test("a ticked subcategory without its parent shows at the top level", () => {
  const groups = buildGroups(pcCategories, pcItems, new Set(["teclado", "casa", ""]));
  assert.deepEqual(
    groups.map((group) => [group.id, group.depth, group.items.map((entry) => entry.id)]),
    [
      ["teclado", 0, ["t1"]],
      ["casa", 0, []],
      [null, 0, ["loose", "lost"]],
    ],
  );
});

test("hides the uncategorized group only when it is empty and nothing is filtered", () => {
  const groups = buildGroups(pcCategories, pcItems.slice(0, 4));
  assert.equal(
    groups.some((group) => group.id == null),
    false,
  );
});

test("moves a card inside a subcategory and keeps the tree order for the rest", () => {
  const items = [
    item({ id: "g1", name: "G1", categoryId: "gamer", position: 0 }),
    item({ id: "g2", name: "G2", categoryId: "gamer", position: 1 }),
    item({ id: "p1", name: "P1", categoryId: "perifericos", position: 2 }),
    item({ id: "c1", name: "C1", categoryId: "casa", position: 3 }),
  ];
  assert.deepEqual(idsAfterMove(items, pcCategories, "gamer", 1, 0), ["p1", "g2", "g1", "c1"]);
});
