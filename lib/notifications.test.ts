import assert from "node:assert/strict";
import test from "node:test";

import { allowedBackendPath } from "./bff-path.ts";
import {
  badgeText,
  dropNotification,
  filterByTab,
  markAllRead,
  markRead,
  parseNotifications,
} from "./notifications.ts";

const payload = {
  unread: 1,
  notifications: [
    {
      id: "n1",
      kind: "price_drop",
      title: "Preço caiu",
      body: "Cafeteira agora custa R$ 499,90",
      item_id: "i1",
      list_id: "l1",
      read: false,
      created_at: "2026-12-01T10:00:00+00:00",
    },
    { id: "n2", title: "Antigo", body: "", read: true, created_at: "2026-11-30T10:00:00+00:00" },
    { title: "sem id", body: "ignorado" },
  ],
};

test("notifications are normalized and entries without an id are dropped", () => {
  const parsed = parseNotifications(payload);
  assert.equal(parsed.unread, 1);
  assert.deepEqual(
    parsed.items.map((item) => item.id),
    ["n1", "n2"],
  );
  assert.deepEqual(parsed.items[0], {
    id: "n1",
    kind: "price_drop",
    title: "Preço caiu",
    body: "Cafeteira agora custa R$ 499,90",
    itemId: "i1",
    listId: "l1",
    eventId: null,
    read: false,
    createdAt: "2026-12-01T10:00:00+00:00",
    deletedAt: null,
  });
  assert.equal(parsed.items[1]?.listId, null);
  assert.equal(parsed.items[1]?.title, "Antigo");
});

test("a broken payload becomes an empty list instead of an error", () => {
  assert.deepEqual(parseNotifications(null), { items: [], unread: 0, trashCount: 0 });
  assert.deepEqual(parseNotifications({ notifications: "x" }), {
    items: [],
    unread: 0,
    trashCount: 0,
  });
});

test("the unread count falls back to counting unread entries", () => {
  const parsed = parseNotifications({
    notifications: [
      { id: "a", read: false },
      { id: "b", read: false },
      { id: "c", read: true },
    ],
  });
  assert.equal(parsed.unread, 2);
});

test("the badge caps at 9+ and hides at zero", () => {
  assert.equal(badgeText(0), null);
  assert.equal(badgeText(3), "3");
  assert.equal(badgeText(9), "9");
  assert.equal(badgeText(10), "9+");
});

test("marking everything read clears the count and keeps the entries", () => {
  const next = markAllRead(parseNotifications(payload));
  assert.equal(next.unread, 0);
  assert.equal(next.items.length, 2);
  assert.equal(
    next.items.every((item) => item.read),
    true,
  );
});

test("the browser may act on one notification by id, nothing else under them", () => {
  assert.equal(allowedBackendPath(["notifications"]), "notifications");
  assert.equal(allowedBackendPath(["notifications", "read"]), "notifications/read");
  assert.equal(allowedBackendPath(["notifications", "n1"]), "notifications/n1");
  assert.equal(allowedBackendPath(["notifications", "n1", "read"]), "notifications/n1/read");
  assert.equal(allowedBackendPath(["notifications", "n1", "restore"]), "notifications/n1/restore");
  assert.equal(
    allowedBackendPath(["notifications", "n1", "permanent"]),
    "notifications/n1/permanent",
  );
  assert.equal(allowedBackendPath(["notifications", "n1", "other"]), null);
  assert.equal(allowedBackendPath(["notifications", "n1", "read", "x"]), null);
  assert.equal(allowedBackendPath(["notifications", "..", "read"]), null);
});

const mixed = parseNotifications({
  unread: 7,
  trash_count: 2,
  notifications: [
    { id: "a", read: false, created_at: "2026-12-01T10:00:00Z" },
    { id: "b", read: true, created_at: "2026-12-03T10:00:00Z" },
    { id: "c", read: false, created_at: "2026-12-02T10:00:00Z" },
    { id: "d", read: true, created_at: "2026-11-01T10:00:00Z", deleted_at: "2026-12-04T10:00:00Z" },
    { id: "e", read: true, created_at: "2026-11-02T10:00:00Z", deleted_at: "2026-12-05T10:00:00Z" },
  ],
});

test("the counts come from the API even when the list is shorter", () => {
  assert.equal(mixed.unread, 7);
  assert.equal(mixed.trashCount, 2);
});

test("each tab lists its own notifications, newest first, and never mixes in the trash", () => {
  const ids = (tab: Parameters<typeof filterByTab>[1]) =>
    filterByTab(mixed.items, tab).map((item) => item.id);
  assert.deepEqual(ids("all"), ["b", "c", "a"]);
  assert.deepEqual(ids("unread"), ["c", "a"]);
  assert.deepEqual(ids("read"), ["b"]);
  // The trash lists what was deleted most recently first.
  assert.deepEqual(ids("trash"), ["e", "d"]);
});

test("reading one notification lowers the count once and ignores unknown or read ones", () => {
  const next = markRead(mixed, "a");
  assert.equal(next.unread, 6);
  assert.equal(next.items.find((item) => item.id === "a")?.read, true);
  assert.equal(markRead(next, "a"), next);
  assert.equal(markRead(mixed, "b"), mixed);
  assert.equal(markRead(mixed, "zzz"), mixed);
});

test("dropping a notification lowers the unread count only for an unread one", () => {
  assert.equal(dropNotification(mixed, "a").unread, 6);
  assert.equal(dropNotification(mixed, "b").unread, 7);
  assert.equal(dropNotification(mixed, "d").unread, 7);
  assert.deepEqual(
    dropNotification(mixed, "a").items.map((item) => item.id),
    ["b", "c", "d", "e"],
  );
  assert.equal(dropNotification(mixed, "zzz"), mixed);
});
