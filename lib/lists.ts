import type { WishList } from "./domain.ts";

/** How many lists the home page shows; "Ver todas" (`/listas`) has the rest. */
export const HOME_LISTS = 6;

type NamedList = Pick<WishList, "name" | "role">;

/** The first `HOME_LISTS`, in the API's order (most recently changed first). */
export function homeLists<T>(lists: readonly T[]): T[] {
  return lists.slice(0, HOME_LISTS);
}

/** Text folded for the list search: no accents, lower case, single spaces. */
export function listSearchKey(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lists whose name contains the query, ignoring accents and case. An empty query keeps all. */
export function searchLists<T extends NamedList>(lists: readonly T[], query: string): T[] {
  const key = listSearchKey(query);
  if (!key) return [...lists];
  return lists.filter((list) => listSearchKey(list.name).includes(key));
}

/**
 * "Minhas listas" (the account owns them, shared or not) and "Compartilhadas comigo" (someone
 * else's, where the account edits or views). The order inside each group is kept.
 */
export function splitLists<T extends NamedList>(lists: readonly T[]): { mine: T[]; shared: T[] } {
  const mine: T[] = [];
  const shared: T[] = [];
  for (const list of lists) (list.role === "owner" ? mine : shared).push(list);
  return { mine, shared };
}
