import { sumPrices, type MoneyTotal } from "./money.ts";

export type ListRole = "owner" | "editor" | "viewer";

/**
 * The store link an item card may open, or null. Only absolute http(s) links pass, so a stored
 * `javascript:` or relative value never becomes a clickable href; `.invalid` is the placeholder
 * host the API writes when an old item had no link.
 */
export function productHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.hostname === "invalid" || parsed.hostname.endsWith(".invalid")) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * What a click on an item opens: the API's `buy_url` (the link with the store's affiliate code),
 * or the saved link when the API sends none. Both go through `productHref`.
 */
export function buyHref(buyUrl: unknown, url: unknown): string | null {
  return (
    productHref(typeof buyUrl === "string" ? buyUrl : null) ??
    productHref(typeof url === "string" ? url : null)
  );
}

export type ListMember = {
  userId: string;
  email: string;
  label: string;
  initials: string;
  role: ListRole;
  hasAvatar: boolean;
  avatarAt: string | null;
};

export type WishList = {
  id: string;
  name: string;
  shareToken: string | null;
  inviteEditorUrl: string | null;
  inviteViewerUrl: string | null;
  sharePath: string | null;
  shortUrl: string | null;
  itemCount: number;
  unpricedCount: number;
  totals: MoneyTotal[];
  purchasedTotals: MoneyTotal[];
  role: ListRole;
  collaborative: boolean;
  members: ListMember[];
  budget: number | null;
  budgetCurrency: string | null;
  reservationsEnabled: boolean;
  showReservations: boolean;
  /** False when the list is read-only on the free plan (Plus ran out). */
  writable: boolean;
};

export type EmailInvite = {
  id: string;
  email: string;
  role: "editor" | "viewer";
  expiresAt: string;
  status: "pending" | "failed";
  createdAt: string;
};

export type InvitePreview = {
  kind: "link" | "email";
  listId: string;
  listName: string;
  role: "editor" | "viewer";
  expiresAt: string | null;
};

export type EmailInviteResult =
  { kind: "member"; members: ListMember[] } | { kind: "invite"; invite: EmailInvite };

export type WishCategory = {
  id: string;
  name: string;
  position: number;
  /** Parent category on the same list, or null at the root. */
  parentId: string | null;
};

export type PublicShareItem = {
  id: string;
  name: string;
  url: string | null;
  /** What a click opens (`buyHref`). */
  buyUrl: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  status: string;
  categoryId: string | null;
  purchased: boolean;
  reserved: boolean;
  reservedByMe: boolean;
};

export type PublicShareSnapshot = {
  listName: string;
  categories: WishCategory[];
  items: PublicShareItem[];
};

export type WishItem = {
  id: string;
  name: string;
  url: string;
  /** What a click on the title opens: the link with the store's affiliate code, or `url`. */
  buyUrl: string | null;
  imageUrl: string | null;
  price: number | null;
  currency: string | null;
  store: string | null;
  status: string;
  message: string | null;
  listId: string | null;
  categoryId: string | null;
  purchased: boolean;
  reserved: boolean;
  reservedLabel: string | null;
  reservedByMe: boolean;
  reservedById: string | null;
  reservedByHasAvatar: boolean;
  reservedByAvatarAt: string | null;
  addedByLabel: string | null;
  addedById: string | null;
  addedByHasAvatar: boolean;
  addedByAvatarAt: string | null;
  priority: string;
  position: number;
  note: string | null;
  color: string | null;
  sizeLabel: string | null;
  voltage: string | null;
  quantity: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ListSnapshot = {
  items: WishItem[];
  categories: WishCategory[];
  list: WishList | null;
  unpricedCount: number;
};

export function roleLabel(role: string): string {
  if (role === "owner") return "Dono";
  if (role === "editor") return "Pode editar";
  if (role === "viewer") return "Só pode ver";
  return role;
}

export function canEditRole(role: string): boolean {
  return role === "owner" || role === "editor";
}

export function isOwnerRole(role: string): boolean {
  return role === "owner";
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function moneyList(value: unknown): MoneyTotal[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    return [{ currency: asString(record.currency) ?? "", amount: asNumber(record.amount) ?? 0 }];
  });
}

function members(value: unknown): ListMember[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const record = entry as Record<string, unknown>;
    if (typeof record.user_id !== "string") return [];
    return [
      {
        userId: record.user_id,
        email: asString(record.email) ?? "",
        label: asString(record.label) ?? "",
        initials: asString(record.initials) ?? "?",
        role: asRole(record.role),
        hasAvatar: record.has_avatar === true,
        avatarAt: asString(record.avatar_at),
      },
    ];
  });
}

export function parseMembersPayload(value: unknown): ListMember[] {
  if (!value || typeof value !== "object") return [];
  return members((value as { members?: unknown }).members);
}

function asRole(value: unknown): ListRole {
  if (value === "editor" || value === "viewer" || value === "owner") return value;
  return "viewer";
}

export function parseList(value: unknown): WishList | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.name !== "string") return null;
  return {
    id: record.id,
    name: record.name,
    shareToken: asString(record.share_token),
    inviteEditorUrl: asString(record.invite_editor_url),
    inviteViewerUrl: asString(record.invite_viewer_url),
    sharePath: asString(record.share_path),
    shortUrl: asString(record.short_url),
    itemCount: asNumber(record.item_count) ?? 0,
    unpricedCount: asNumber(record.unpriced_count) ?? 0,
    totals: moneyList(record.totals),
    purchasedTotals: moneyList(record.purchased_totals),
    role: asRole(record.role),
    collaborative: record.collaborative === true,
    members: members(record.members),
    budget: asNumber(record.budget),
    budgetCurrency: asString(record.budget_currency),
    reservationsEnabled: record.reservations_enabled !== false,
    showReservations: record.show_reservations === true,
    // An API from before the plans sends nothing here: the list can be changed.
    writable: record.writable !== false,
  };
}

function inviteRole(value: unknown): "editor" | "viewer" {
  return value === "editor" ? "editor" : "viewer";
}

export function parseEmailInvite(value: unknown): EmailInvite | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    typeof record.email !== "string" ||
    typeof record.expires_at !== "string" ||
    typeof record.created_at !== "string" ||
    (record.status !== "pending" && record.status !== "failed")
  ) {
    return null;
  }
  return {
    id: record.id,
    email: record.email,
    role: inviteRole(record.role),
    expiresAt: record.expires_at,
    status: record.status,
    createdAt: record.created_at,
  };
}

export function parseEmailInviteResult(value: unknown): EmailInviteResult | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (record.kind === "invite") {
    const invite = parseEmailInvite(record.invite);
    return invite ? { kind: "invite", invite } : null;
  }
  if (record.kind === "member") {
    return { kind: "member", members: members(record.members) };
  }
  return null;
}

export function parseEmailInvites(value: unknown): EmailInvite[] {
  if (!value || typeof value !== "object") return [];
  const raw = (value as { invites?: unknown }).invites;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const invite = parseEmailInvite(entry);
    return invite ? [invite] : [];
  });
}

export function parseInvitePreview(value: unknown): InvitePreview | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (
    (record.kind !== "link" && record.kind !== "email") ||
    typeof record.list_id !== "string" ||
    typeof record.list_name !== "string"
  ) {
    return null;
  }
  return {
    kind: record.kind,
    listId: record.list_id,
    listName: record.list_name,
    role: inviteRole(record.role),
    expiresAt: asString(record.expires_at),
  };
}

export function parsePublicShareSnapshot(value: unknown): PublicShareSnapshot | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const list =
    record.list && typeof record.list === "object"
      ? (record.list as Record<string, unknown>)
      : null;
  if (typeof list?.name !== "string") return null;
  const categories = Array.isArray(record.categories)
    ? record.categories.flatMap((entry) => {
        const category = parseCategory(entry);
        return category ? [category] : [];
      })
    : [];
  const items = Array.isArray(record.items)
    ? record.items.flatMap((entry) => {
        if (!entry || typeof entry !== "object") return [];
        const item = entry as Record<string, unknown>;
        if (typeof item.id !== "string" || typeof item.name !== "string") return [];
        return [
          {
            id: item.id,
            name: item.name,
            url: productHref(asString(item.url)),
            buyUrl: buyHref(item.buy_url, item.url),
            imageUrl: asString(item.image_url),
            price: asNumber(item.price),
            currency: asString(item.currency),
            status: asString(item.status) ?? "failed",
            categoryId: asString(item.category_id),
            purchased: item.purchased === true,
            reserved: item.reserved === true,
            reservedByMe: item.reserved_by_me === true,
          },
        ];
      })
    : [];
  return { listName: list.name, categories, items };
}

export function parseListsPayload(value: unknown): WishList[] {
  if (!value || typeof value !== "object") return [];
  const raw = (value as { lists?: unknown }).lists;
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry) => {
    const list = parseList(entry);
    return list ? [list] : [];
  });
}

export function parseCategory(value: unknown): WishCategory | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.name !== "string") return null;
  return {
    id: record.id,
    name: record.name,
    position: asNumber(record.position) ?? 0,
    parentId: asString(record.parent_id),
  };
}

export function parseItem(value: unknown): WishItem | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || typeof record.name !== "string") return null;
  return {
    id: record.id,
    name: record.name,
    url: asString(record.url) ?? "",
    buyUrl: buyHref(record.buy_url, record.url),
    imageUrl: asString(record.image_url),
    price: asNumber(record.price),
    currency: asString(record.currency),
    store: asString(record.store),
    status: asString(record.status) ?? "failed",
    message: asString(record.message),
    listId: asString(record.list_id),
    categoryId: asString(record.category_id),
    purchased: record.purchased === true,
    reserved: record.reserved === true,
    reservedLabel: asString(record.reserved_label),
    reservedByMe: record.reserved_by_me === true,
    reservedById: asString(record.reserved_by_id),
    reservedByHasAvatar: record.reserved_by_has_avatar === true,
    reservedByAvatarAt: asString(record.reserved_by_avatar_at),
    addedByLabel: asString(record.added_by_label),
    addedById: asString(record.added_by_id),
    addedByHasAvatar: record.added_by_has_avatar === true,
    addedByAvatarAt: asString(record.added_by_avatar_at),
    priority: asString(record.priority) ?? "quero",
    position: asNumber(record.position) ?? 0,
    note: asString(record.note),
    color: asString(record.color),
    sizeLabel: asString(record.size_label),
    voltage: asString(record.voltage),
    quantity: asNumber(record.quantity),
    createdAt: asString(record.created_at) ?? "",
    updatedAt: asString(record.updated_at) ?? "",
  };
}

export function parseSnapshot(value: unknown): ListSnapshot {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const items = Array.isArray(record.items)
    ? record.items.flatMap((entry) => {
        const item = parseItem(entry);
        return item ? [item] : [];
      })
    : [];
  const categories = Array.isArray(record.categories)
    ? record.categories
        .flatMap((entry) => {
          const category = parseCategory(entry);
          return category ? [category] : [];
        })
        .sort((a, b) => a.position - b.position)
    : [];
  return {
    items,
    categories,
    list: parseList(record.list),
    unpricedCount:
      asNumber(record.unpriced_count) ?? items.filter((item) => item.price == null).length,
  };
}

export function listTotals(list: WishList): { pending: MoneyTotal[]; bought: MoneyTotal[] } {
  if (list.totals.length || list.purchasedTotals.length) {
    return { pending: list.totals, bought: list.purchasedTotals };
  }
  return { pending: [], bought: [] };
}

export function snapshotTotals(items: WishItem[]): { pending: MoneyTotal[]; bought: MoneyTotal[] } {
  return {
    pending: sumPrices(items.filter((item) => !item.purchased)),
    bought: sumPrices(items.filter((item) => item.purchased)),
  };
}
