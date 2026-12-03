import assert from "node:assert/strict";
import test from "node:test";

import { PENDING_NAME, pendingParts } from "./pending-item.ts";

const base = { status: "pending", name: PENDING_NAME, price: null };

test("a new item without anything typed waits for its name and price", () => {
  assert.deepEqual(pendingParts(base), { pending: true, name: true, price: true });
  assert.equal(pendingParts({ ...base, name: ` ${PENDING_NAME} ` }).name, true);
});

test("a name or price typed by hand shows at once while the store is read", () => {
  assert.deepEqual(pendingParts({ ...base, name: "Fone novo", price: 99.9 }), {
    pending: true,
    name: false,
    price: false,
  });
  assert.equal(pendingParts({ ...base, price: 0 }).price, false);
});

test("a finished read never shows a skeleton, even with the placeholder name", () => {
  for (const status of ["ok", "partial", "failed"]) {
    assert.deepEqual(pendingParts({ ...base, status }), {
      pending: false,
      name: false,
      price: false,
    });
  }
});
