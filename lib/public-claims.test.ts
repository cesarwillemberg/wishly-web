import assert from "node:assert/strict";
import test from "node:test";

import {
  CLAIMS_STORAGE_KEY,
  claimsToDrop,
  readClaims,
  removeClaim,
  writeClaim,
  type ClaimStorage,
} from "./public-claims.ts";

function memoryStorage(initial: Record<string, string> = {}): ClaimStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

test("claims are isolated per share token and item", () => {
  const storage = memoryStorage();
  writeClaim(storage, "list-a-token", "item-1", "claim-one");
  writeClaim(storage, "list-a-token", "item-2", "claim-two");
  writeClaim(storage, "list-b-token", "item-1", "claim-other");

  assert.equal(CLAIMS_STORAGE_KEY, "wishly_reservation_claims_v1");
  assert.deepEqual(readClaims(storage, "list-a-token"), {
    "item-1": "claim-one",
    "item-2": "claim-two",
  });
  assert.deepEqual(readClaims(storage, "list-b-token"), { "item-1": "claim-other" });
  assert.deepEqual(readClaims(storage, "unknown-token"), {});
});

test("removing a claim keeps the other claims and drops empty lists", () => {
  const storage = memoryStorage();
  writeClaim(storage, "list-a-token", "item-1", "claim-one");
  writeClaim(storage, "list-a-token", "item-2", "claim-two");
  removeClaim(storage, "list-a-token", "item-1");
  assert.deepEqual(readClaims(storage, "list-a-token"), { "item-2": "claim-two" });
  removeClaim(storage, "list-a-token", "item-2");
  assert.deepEqual(JSON.parse(storage.data[CLAIMS_STORAGE_KEY]), {});
});

test("invalid stored data is discarded instead of being sent to the server", () => {
  for (const raw of ["not json", "[]", "null", '"text"', '{"list-a-token":"x"}']) {
    const storage = memoryStorage({ [CLAIMS_STORAGE_KEY]: raw });
    assert.deepEqual(readClaims(storage, "list-a-token"), {});
  }
  const storage = memoryStorage({
    [CLAIMS_STORAGE_KEY]: JSON.stringify({
      "list-a-token": {
        "item-1": "valid_claim-1",
        "item-2": 42,
        "item-3": "bad,claim:x",
        "bad item": "claim",
      },
    }),
  });
  assert.deepEqual(readClaims(storage, "list-a-token"), { "item-1": "valid_claim-1" });
});

test("a broken storage never throws", () => {
  const broken: ClaimStorage = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
  assert.deepEqual(readClaims(broken, "list-a-token"), {});
  assert.doesNotThrow(() => writeClaim(broken, "list-a-token", "item-1", "claim"));
  assert.doesNotThrow(() => removeClaim(broken, "list-a-token", "item-1"));
});

test("stale claims are dropped when the server no longer says the item is ours", () => {
  const claims = { "item-1": "c1", "item-2": "c2", "item-3": "c3" };
  const items = [
    { id: "item-1", reservedByMe: true },
    { id: "item-2", reservedByMe: false },
  ];
  assert.deepEqual(claimsToDrop(claims, items), ["item-2", "item-3"]);
  assert.deepEqual(claimsToDrop({}, items), []);
});
