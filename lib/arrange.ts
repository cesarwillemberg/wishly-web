import { flattenCategories, type CategoryNode } from "./categories.ts";

export type SortKey =
  "manual" | "price_asc" | "price_desc" | "date" | "store" | "name" | "priority";

type ArrangedItem = {
  id: string;
  name: string;
  price: number | null;
  currency: string | null;
  store: string | null;
  categoryId: string | null;
  purchased: boolean;
  priority: string;
  position: number;
  note: string | null;
  color: string | null;
  sizeLabel: string | null;
  voltage: string | null;
  createdAt: string;
};

type ArrangedCategory = CategoryNode;

export const SORTS: { value: SortKey; label: string }[] = [
  { value: "manual", label: "Manual" },
  { value: "price_asc", label: "Preço ↑" },
  { value: "price_desc", label: "Preço ↓" },
  { value: "date", label: "Data" },
  { value: "store", label: "Loja" },
  { value: "name", label: "Nome" },
  { value: "priority", label: "Prioridade" },
];

export function isSortKey(value: string | null): value is SortKey {
  return SORTS.some((entry) => entry.value === value);
}

type Categorized = { categoryId: string | null };

export type ItemGroup<T extends Categorized = ArrangedItem> = {
  id: string | null;
  name: string;
  /** Items placed directly in this category. */
  items: T[];
  /** These items plus the ones in every subcategory, for counts and totals. */
  allItems: T[];
  /** 0 at the top of what is shown; a subcategory is one more than its parent. */
  depth: number;
  /** Shown ancestors, from the top down, so a collapsed parent can hide its subcategories. */
  ancestorIds: string[];
  hasChildren: boolean;
};

function priorityRank(value: string): number {
  if (value === "muito") return 0;
  if (value === "talvez") return 2;
  return 1;
}

export function arrangeItems<T extends ArrangedItem>(
  source: T[],
  options: { query: string; priority: string; sort: SortKey; hidePurchased: boolean },
): T[] {
  const query = options.query.trim().toLowerCase();
  const items = source.filter((item) => {
    if (options.hidePurchased && item.purchased) return false;
    if (options.priority !== "todas" && item.priority !== options.priority) return false;
    if (!query) return true;
    const details = `${item.color ?? ""} ${item.sizeLabel ?? ""} ${item.voltage ?? ""}`;
    return (
      item.name.toLowerCase().includes(query) ||
      (item.store ?? "").toLowerCase().includes(query) ||
      (item.note ?? "").toLowerCase().includes(query) ||
      details.toLowerCase().includes(query)
    );
  });
  items.sort((a, b) => {
    switch (options.sort) {
      case "price_asc":
        return (a.price ?? 1e12) - (b.price ?? 1e12);
      case "price_desc":
        return (b.price ?? -1) - (a.price ?? -1);
      case "name":
        return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      case "store":
        return (a.store ?? "").toLowerCase().localeCompare((b.store ?? "").toLowerCase());
      case "priority":
        return priorityRank(a.priority) - priorityRank(b.priority);
      case "date":
        return b.createdAt.localeCompare(a.createdAt);
      default: {
        const byPosition = a.position - b.position;
        if (byPosition !== 0) return byPosition;
        return a.createdAt.localeCompare(b.createdAt);
      }
    }
  });
  return items;
}

export function canReorder(options: {
  canEdit: boolean;
  sort: SortKey;
  query: string;
  priority: string;
  hidePurchased: boolean;
}): boolean {
  return (
    options.canEdit &&
    options.sort === "manual" &&
    options.query.trim() === "" &&
    options.priority === "todas" &&
    !options.hidePurchased
  );
}

/**
 * Item sections in tree order: each category, then its subcategories, then
 * "Sem categoria". An item whose category is unknown counts as uncategorized.
 * `filterId` is null for everything, "" for uncategorized only, or a category
 * id to show that category with all of its subcategories.
 */
export function buildGroups<T extends Categorized>(
  categories: ArrangedCategory[],
  items: T[],
  filterId?: string | null,
): ItemGroup<T>[] {
  const flat = flattenCategories(categories);
  const known = new Set(flat.map((category) => category.id));
  const own = new Map<string | null, T[]>();
  for (const item of items) {
    const key = item.categoryId != null && known.has(item.categoryId) ? item.categoryId : null;
    const bucket = own.get(key) ?? [];
    bucket.push(item);
    own.set(key, bucket);
  }
  const all = new Map<string, T[]>();
  for (const category of flat) {
    const direct = own.get(category.id) ?? [];
    for (const id of [...category.ancestorIds, category.id]) {
      const bucket = all.get(id) ?? [];
      bucket.push(...direct);
      all.set(id, bucket);
    }
  }
  const withChildren = new Set(flat.flatMap((category) => category.ancestorIds.at(-1) ?? []));
  const groups: ItemGroup<T>[] = flat.map((category) => ({
    id: category.id,
    name: category.name,
    items: own.get(category.id) ?? [],
    allItems: sortLike(items, all.get(category.id) ?? []),
    depth: category.depth,
    ancestorIds: category.ancestorIds,
    hasChildren: withChildren.has(category.id),
  }));
  const loose = own.get(null) ?? [];
  const uncategorized: ItemGroup<T> = {
    id: null,
    name: "Sem categoria",
    items: loose,
    allItems: loose,
    depth: 0,
    ancestorIds: [],
    hasChildren: false,
  };
  if (filterId == null) return loose.length ? [...groups, uncategorized] : groups;
  if (filterId === "") return [uncategorized];
  const top = groups.find((group) => group.id === filterId);
  if (!top) return [];
  return groups
    .filter((group) => group.id === filterId || group.ancestorIds.includes(filterId))
    .map((group) => ({
      ...group,
      depth: group.depth - top.depth,
      ancestorIds: group.ancestorIds.slice(top.depth),
    }));
}

/** Keeps the caller's item order (search and sort) inside a subtree total. */
function sortLike<T>(order: T[], subset: T[]): T[] {
  if (subset.length < 2) return subset;
  const wanted = new Set(subset);
  return order.filter((entry) => wanted.has(entry));
}

/** Full item id order after moving one card inside its category, matching the Flutter reorder. */
export function idsAfterMove(
  items: ArrangedItem[],
  categories: ArrangedCategory[],
  categoryId: string | null,
  oldIndex: number,
  newIndex: number,
): string[] | null {
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return null;
  const ordered = flattenCategories(categories);
  const known = new Set(ordered.map((category) => category.id));
  const byCategory = new Map<string | null, ArrangedItem[]>();
  for (const item of items) {
    const key = item.categoryId != null && known.has(item.categoryId) ? item.categoryId : null;
    const group = byCategory.get(key) ?? [];
    group.push(item);
    byCategory.set(key, group);
  }
  for (const group of byCategory.values()) {
    group.sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
  }
  const group = [...(byCategory.get(categoryId) ?? [])];
  if (oldIndex >= group.length || newIndex >= group.length) return null;
  const [moved] = group.splice(oldIndex, 1);
  group.splice(newIndex, 0, moved);
  byCategory.set(categoryId, group);
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const category of ordered) {
    for (const item of byCategory.get(category.id) ?? []) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        ids.push(item.id);
      }
    }
  }
  for (const item of byCategory.get(null) ?? []) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      ids.push(item.id);
    }
  }
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      ids.push(item.id);
    }
  }
  return ids;
}
