import assert from "node:assert/strict";
import test from "node:test";

import {
  MAX_CATEGORY_DEPTH,
  UNCATEGORIZED_FILTER,
  categoryPath,
  descendantIds,
  filterChips,
  flattenCategories,
  indentedName,
  parentOptions,
  pruneCategoryFilter,
  siblingIdsAfterStep,
  siblingsOf,
  subtreeHeight,
  toggleCategoryFilter,
} from "./categories.ts";

const pc = [
  { id: "mouse", name: "Mouse", position: 3, parentId: "perifericos" },
  { id: "casa", name: "Casa", position: 0, parentId: null },
  { id: "perifericos", name: "Periféricos", position: 1, parentId: null },
  { id: "teclado", name: "Teclado", position: 2, parentId: "perifericos" },
  { id: "gamer", name: "Gamer", position: 4, parentId: "mouse" },
];

test("flattens the tree depth-first with each level in saved order", () => {
  const flat = flattenCategories(pc);
  assert.deepEqual(
    flat.map((category) => [category.id, category.depth]),
    [
      ["casa", 0],
      ["perifericos", 0],
      ["teclado", 1],
      ["mouse", 1],
      ["gamer", 2],
    ],
  );
  assert.deepEqual(flat.find((category) => category.id === "gamer")?.ancestorIds, [
    "perifericos",
    "mouse",
  ]);
});

test("treats unknown parents and cycles as the root instead of hiding categories", () => {
  const flat = flattenCategories([
    { id: "orfa", name: "Órfã", position: 0, parentId: "apagada" },
    { id: "a", name: "A", position: 1, parentId: "b" },
    { id: "b", name: "B", position: 2, parentId: "a" },
    { id: "velha", name: "Sem pai", position: 3 },
  ]);
  assert.equal(flat.length, 4);
  assert.equal(flat.find((category) => category.id === "orfa")?.depth, 0);
  assert.equal(flat.find((category) => category.id === "velha")?.depth, 0);
  assert.deepEqual(
    new Set(flat.map((category) => category.id)),
    new Set(["orfa", "a", "b", "velha"]),
  );
});

test("finds descendants, paths and subtree height", () => {
  assert.deepEqual(descendantIds(pc, "perifericos"), new Set(["teclado", "mouse", "gamer"]));
  assert.deepEqual(descendantIds(pc, "gamer"), new Set());
  assert.equal(categoryPath(pc, "gamer"), "Periféricos › Mouse › Gamer");
  assert.equal(categoryPath(pc, "casa"), "Casa");
  assert.equal(categoryPath(pc, "nada"), "");
  assert.equal(categoryPath(pc, null), "");
  assert.equal(subtreeHeight(pc, "perifericos"), 3);
  assert.equal(subtreeHeight(pc, "gamer"), 1);
  assert.equal(subtreeHeight(pc, null), 1);
});

test("parent options exclude the category, its subcategories and too-deep places", () => {
  assert.deepEqual(
    parentOptions(pc, "perifericos").map((category) => category.id),
    ["casa"],
  );
  assert.deepEqual(
    parentOptions(pc, "mouse").map((category) => category.id),
    ["casa", "perifericos", "teclado"],
  );
  const chain = Array.from({ length: MAX_CATEGORY_DEPTH }, (_, index) => ({
    id: `n${index + 1}`,
    name: `Nível ${index + 1}`,
    position: index,
    parentId: index ? `n${index}` : null,
  }));
  // A new category fits under level 4 at most, so it becomes level 5.
  assert.deepEqual(
    parentOptions(chain, null).map((category) => category.id),
    ["n1", "n2", "n3", "n4"],
  );
});

test("moves a category one step among its siblings only", () => {
  assert.deepEqual(siblingIdsAfterStep(pc, "mouse", -1), {
    parentId: "perifericos",
    ids: ["mouse", "teclado"],
  });
  assert.equal(siblingIdsAfterStep(pc, "teclado", -1), null);
  assert.deepEqual(siblingIdsAfterStep(pc, "casa", 1), {
    parentId: null,
    ids: ["perifericos", "casa"],
  });
  assert.equal(siblingIdsAfterStep(pc, "gamer", 1), null);
  assert.deepEqual(
    siblingsOf(pc, null).map((category) => category.id),
    ["casa", "perifericos"],
  );
});

test("ticking a category ticks its subcategories, which can be unticked alone", () => {
  const all = toggleCategoryFilter(pc, new Set(), "perifericos");
  assert.deepEqual(all, new Set(["perifericos", "teclado", "mouse", "gamer"]));
  const noMouse = toggleCategoryFilter(pc, all, "mouse");
  assert.deepEqual(noMouse, new Set(["perifericos", "teclado"]));
  assert.deepEqual(toggleCategoryFilter(pc, noMouse, "gamer"), new Set([...noMouse, "gamer"]));
  assert.deepEqual(toggleCategoryFilter(pc, noMouse, "perifericos"), new Set());
  const loose = toggleCategoryFilter(pc, new Set(["casa"]), UNCATEGORIZED_FILTER);
  assert.deepEqual(loose, new Set(["casa", ""]));
  assert.deepEqual(toggleCategoryFilter(pc, loose, ""), new Set(["casa"]));
});

test("drops deleted categories from the filter and keeps the same set otherwise", () => {
  const selected = new Set(["casa", ""]);
  assert.equal(pruneCategoryFilter(pc, selected), selected);
  assert.deepEqual(pruneCategoryFilter(pc, new Set(["apagada", "casa"])), new Set(["casa"]));
});

test("a whole ticked branch is one chip, a partial branch one chip per category", () => {
  const whole = filterChips(pc, new Set(["perifericos", "teclado", "mouse", "gamer", ""]));
  assert.deepEqual(
    whole.map((chip) => [chip.label, chip.ids]),
    [
      ["Periféricos", ["perifericos", "teclado", "mouse", "gamer"]],
      ["Sem categoria", [""]],
    ],
  );
  const partial = filterChips(pc, new Set(["perifericos", "mouse", "gamer", "casa"]));
  assert.deepEqual(
    partial.map((chip) => [chip.label, chip.ids]),
    [
      ["Casa", ["casa"]],
      ["Periféricos", ["perifericos"]],
      ["Periféricos › Mouse", ["mouse", "gamer"]],
    ],
  );
  assert.deepEqual(filterChips(pc, new Set()), []);
});

test("indents option labels by depth", () => {
  const flat = flattenCategories(pc);
  assert.equal(indentedName(flat[0]), "Casa");
  assert.equal(indentedName(flat[4]), "\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0↳ Gamer");
});
