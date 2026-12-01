export type AppNotification = {
  id: string;
  kind: string;
  title: string;
  body: string;
  itemId: string | null;
  listId: string | null;
  read: boolean;
  createdAt: string;
};

export type NotificationsState = { items: AppNotification[]; unread: number };

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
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
        read: row.read === true,
        createdAt: text(row.created_at) ?? "",
      },
    ];
  });
  const unread =
    typeof record.unread === "number" && Number.isFinite(record.unread)
      ? record.unread
      : items.filter((item) => !item.read).length;
  return { items, unread };
}

export function badgeText(unread: number): string | null {
  if (unread <= 0) return null;
  return unread > 9 ? "9+" : String(unread);
}

export function markAllRead(state: NotificationsState): NotificationsState {
  return { items: state.items.map((item) => ({ ...item, read: true })), unread: 0 };
}
