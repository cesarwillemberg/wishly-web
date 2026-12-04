import assert from "node:assert/strict";
import test from "node:test";
import {
  readToken,
  removeToken,
  SANTA_STORAGE_KEY,
  takeTokenFromHash,
  writeToken,
  type TokenStorage,
} from "./secret-santa-token.ts";

function memoryStorage(initial: Record<string, string> = {}): TokenStorage & {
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

test("tokens are kept per group slug", () => {
  const storage = memoryStorage();
  writeToken(storage, "AbCdEfGh2345", "token_A-1");
  writeToken(storage, "ZyXwVuTs9876", "token_B-2");
  assert.equal(readToken(storage, "AbCdEfGh2345"), "token_A-1");
  assert.equal(readToken(storage, "ZyXwVuTs9876"), "token_B-2");
  removeToken(storage, "AbCdEfGh2345");
  assert.equal(readToken(storage, "AbCdEfGh2345"), null);
  removeToken(storage, "ZyXwVuTs9876");
  assert.equal(SANTA_STORAGE_KEY in storage.data, false);
});

test("unsafe or broken values are ignored", () => {
  const storage = memoryStorage({
    [SANTA_STORAGE_KEY]: JSON.stringify({ good: "ok_1", bad: "a,b", "x y": "ok", arr: ["a"] }),
  });
  assert.equal(readToken(storage, "good"), "ok_1");
  assert.equal(readToken(storage, "bad"), null);
  writeToken(storage, "slug", "has space");
  assert.equal(readToken(storage, "slug"), null);
  assert.equal(readToken(memoryStorage({ [SANTA_STORAGE_KEY]: "{oops" }), "good"), null);
});

test("storage errors never throw", () => {
  const broken: TokenStorage = {
    getItem: () => {
      throw new Error("denied");
    },
    setItem: () => {
      throw new Error("full");
    },
    removeItem: () => {
      throw new Error("denied");
    },
  };
  assert.equal(readToken(broken, "s"), null);
  writeToken(broken, "s", "t");
});

test("the personal link fragment yields the token", () => {
  assert.equal(takeTokenFromHash("#p=abc_DEF-123"), "abc_DEF-123");
  assert.equal(takeTokenFromHash("p=abc"), "abc");
  assert.equal(takeTokenFromHash("#x=1&p=abc"), "abc");
  assert.equal(takeTokenFromHash("#p=a%2Cb"), null);
  assert.equal(takeTokenFromHash(""), null);
  assert.equal(takeTokenFromHash("#/l/abc"), null);
});
