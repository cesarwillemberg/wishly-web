import assert from "node:assert/strict";
import test from "node:test";

import { allowedBackendPath } from "./bff-path.ts";
import { badgeText, markAllRead, parseNotifications } from "./notifications.ts";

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
    read: false,
    createdAt: "2026-12-01T10:00:00+00:00",
  });
  assert.equal(parsed.items[1]?.listId, null);
  assert.equal(parsed.items[1]?.title, "Antigo");
});

test("a broken payload becomes an empty list instead of an error", () => {
  assert.deepEqual(parseNotifications(null), { items: [], unread: 0 });
  assert.deepEqual(parseNotifications({ notifications: "x" }), { items: [], unread: 0 });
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

test("the browser may list notifications and mark them read, nothing else under them", () => {
  assert.equal(allowedBackendPath(["notifications"]), "notifications");
  assert.equal(allowedBackendPath(["notifications", "read"]), "notifications/read");
  assert.equal(allowedBackendPath(["notifications", "n1"]), null);
});
