/** Pure rules for nested categories. The API enforces the same limits. */

export const MAX_CATEGORY_DEPTH = 5;

export type CategoryNode = {
  id: string;
  name: string;
  position: number;
  /** Missing or null means the root. */
  parentId?: string | null;
};

/** A category in tree order. `depth` is 0 at the root; `ancestorIds` go from the root down. */
export type FlatCategory<T extends CategoryNode = CategoryNode> = T & {
  depth: number;
  ancestorIds: string[];
};

/** Children by parent id; a missing or unknown parent counts as the root (`null`). */
function childrenByParent<T extends CategoryNode>(categories: T[]): Map<string | null, T[]> {
  const known = new Set(categories.map((category) => category.id));
  const order = new Map(categories.map((category, index) => [category.id, index]));
  const byParent = new Map<string | null, T[]>();
  categories.forEach((category) => {
    const parent =
      category.parentId != null && known.has(category.parentId) && category.parentId !== category.id
        ? category.parentId
        : null;
    const siblings = byParent.get(parent) ?? [];
    siblings.push(category);
    byParent.set(parent, siblings);
  });
  for (const siblings of byParent.values()) {
    siblings.sort(
      (a, b) => a.position - b.position || (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0),
    );
  }
  return byParent;
}

/** Every category in depth-first order: each parent, then its subcategories. */
export function flattenCategories<T extends CategoryNode>(categories: T[]): FlatCategory<T>[] {
  const byParent = childrenByParent(categories);
  const result: FlatCategory<T>[] = [];
  const seen = new Set<string>();
  function walk(parent: string | null, ancestors: string[]) {
    for (const category of byParent.get(parent) ?? []) {
      if (seen.has(category.id)) continue;
      seen.add(category.id);
      result.push({ ...category, depth: ancestors.length, ancestorIds: ancestors });
      walk(category.id, [...ancestors, category.id]);
    }
  }
  walk(null, []);
  // A cycle in bad data leaves categories unreached; show them at the root instead of hiding them.
  for (const category of categories) {
    if (!seen.has(category.id)) {
      seen.add(category.id);
      result.push({ ...category, depth: 0, ancestorIds: [] });
      walk(category.id, [category.id]);
    }
  }
  return result;
}

/** Subcategories at any level below `id`, without `id` itself. */
export function descendantIds(categories: CategoryNode[], id: string): Set<string> {
  const found = new Set<string>();
  for (const category of flattenCategories(categories)) {
    if (category.ancestorIds.includes(id)) found.add(category.id);
  }
  return found;
}

/** "Periféricos › Mouse" for a category, or an empty string when it is unknown. */
export function categoryPath(categories: CategoryNode[], id: string | null): string {
  if (id == null) return "";
  const flat = flattenCategories(categories);
  const byId = new Map(flat.map((category) => [category.id, category]));
  const found = byId.get(id);
  if (!found) return "";
  return [...found.ancestorIds, found.id]
    .map((entry) => byId.get(entry)?.name ?? "")
    .filter(Boolean)
    .join(" › ");
}

/** Levels in the subtree that starts at `id`, counting `id` itself; 1 for a new category. */
export function subtreeHeight(categories: CategoryNode[], id: string | null): number {
  if (id == null) return 1;
  const flat = flattenCategories(categories);
  const own = flat.find((category) => category.id === id);
  if (!own) return 1;
  let deepest = own.depth;
  for (const category of flat) {
    if (category.ancestorIds.includes(id)) deepest = Math.max(deepest, category.depth);
  }
  return deepest - own.depth + 1;
}

/**
 * Categories that can be the parent of `movingId` (null when creating a new one):
 * never the category itself or one of its subcategories, and never so deep that
 * the result passes MAX_CATEGORY_DEPTH levels.
 */
export function parentOptions<T extends CategoryNode>(
  categories: T[],
  movingId: string | null,
): FlatCategory<T>[] {
  const blocked = movingId == null ? new Set<string>() : descendantIds(categories, movingId);
  if (movingId != null) blocked.add(movingId);
  const height = subtreeHeight(categories, movingId);
  return flattenCategories(categories).filter(
    (category) => !blocked.has(category.id) && category.depth + 1 + height <= MAX_CATEGORY_DEPTH,
  );
}

/** Siblings under `parentId` (null for the root) in their saved order. */
export function siblingsOf<T extends CategoryNode>(categories: T[], parentId: string | null): T[] {
  return flattenCategories(categories)
    .filter((category) => (category.ancestorIds.at(-1) ?? null) === parentId)
    .map((category) => categories.find((entry) => entry.id === category.id) as T);
}

/** Sibling ids after moving `id` one step up (-1) or down (+1), or null when it cannot move. */
export function siblingIdsAfterStep(
  categories: CategoryNode[],
  id: string,
  step: -1 | 1,
): { parentId: string | null; ids: string[] } | null {
  const own = flattenCategories(categories).find((category) => category.id === id);
  if (!own) return null;
  const parentId = own.ancestorIds.at(-1) ?? null;
  const ids = siblingsOf(categories, parentId).map((category) => category.id);
  const index = ids.indexOf(id);
  const target = index + step;
  if (index < 0 || target < 0 || target >= ids.length) return null;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  return { parentId, ids };
}

/** Indented label for a flat `<option>`, since native selects cannot nest deeper than one group. */
export function indentedName(category: FlatCategory): string {
  return `${"\u00a0\u00a0\u00a0".repeat(category.depth)}${category.depth ? "↳ " : ""}${category.name}`;
}
