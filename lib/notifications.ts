export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  itemId: string | null;
  listId: string | null;
  /** A custom event the notice is about (an answer or a message). */
  eventId: string | null;
  read: boolean;
  createdAt: string;
  /** When it went to the trash; null for a notification that is shown. */
  deletedAt: string | null;
};

/** `unread` and `trashCount` come from the API and cover every notification, not only `items`. */
export type NotificationsState = { items: AppNotification[]; unread: number; trashCount: number };

export type NotificationScope = "active" | "trash";
export type NotificationTab = "all" | "unread" | "read" | "trash";

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function count(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseNotifications(value: unknown): NotificationsState {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const raw = Array.isArray(record.notifications) ? record.notifications : [];
  const items = raw.flatMap((entry): AppNotification[] => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const id = text(row.id);
    if (!id) return [];
    return [
      {
        id,
        kind: text(row.kind) ?? "",
        title: text(row.title) ?? "",
        body: text(row.body) ?? "",
        itemId: text(row.item_id),
        listId: text(row.list_id),
        eventId: text(row.event_id),
        read: row.read === true,
        createdAt: text(row.created_at) ?? "",
        deletedAt: text(row.deleted_at),
      },
    ];
  });
  const unread =
    count(record.unread) ?? items.filter((item) => !item.read && !item.deletedAt).length;
  const trashCount = count(record.trash_count) ?? items.filter((item) => item.deletedAt).length;
  return { items, unread, trashCount };
}

export function badgeText(unread: number): string | null {
  if (unread <= 0) return null;
  return unread > 9 ? "9+" : String(unread);
}

/** The newest first, which is also what the API sends; kept here so the screens never depend on it. */
export function sortNewestFirst(items: AppNotification[]): AppNotification[] {
  return [...items].sort((a, b) => time(b.createdAt) - time(a.createdAt));
}

function time(value: string): number {
  const stamp = Date.parse(value);
  return Number.isFinite(stamp) ? stamp : 0;
}

/** What each tab of the notifications page lists. The trash comes from its own request. */
export function filterByTab(items: AppNotification[], tab: NotificationTab): AppNotification[] {
  const shown = items.filter((item) => !item.deletedAt);
  switch (tab) {
    case "unread":
      return sortNewestFirst(shown.filter((item) => !item.read));
    case "read":
      return sortNewestFirst(shown.filter((item) => item.read));
    case "trash":
      return [...items]
        .filter((item) => item.deletedAt)
        .sort((a, b) => time(b.deletedAt ?? "") - time(a.deletedAt ?? ""));
    default:
      return sortNewestFirst(shown);
  }
}

export function markRead(state: NotificationsState, id: string): NotificationsState {
  const target = state.items.find((item) => item.id === id);
  if (!target || target.read) return state;
  return {
    ...state,
    items: state.items.map((item) => (item.id === id ? { ...item, read: true } : item)),
    unread: Math.max(0, state.unread - 1),
  };
}

export function markAllRead(state: NotificationsState): NotificationsState {
  return { ...state, items: state.items.map((item) => ({ ...item, read: true })), unread: 0 };
}

/** Takes one entry out of a list (moved to the trash, restored or removed for good). */
export function dropNotification(state: NotificationsState, id: string): NotificationsState {
  const target = state.items.find((item) => item.id === id);
  if (!target) return state;
  return {
    ...state,
    items: state.items.filter((item) => item.id !== id),
    unread: target.read || target.deletedAt ? state.unread : Math.max(0, state.unread - 1),
  };
}

export function formatWhen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}
