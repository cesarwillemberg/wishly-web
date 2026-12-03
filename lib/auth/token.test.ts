import assert from "node:assert/strict";
import test from "node:test";

import { tokenRemembered } from "./token.ts";

function token(payload: object): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "HS256" })}.${part(payload)}.signature`;
}

test("a renewed session keeps the kind of cookie the person chose", () => {
  assert.equal(tokenRemembered(token({ rm: false })), false);
  assert.equal(tokenRemembered(token({ rm: true })), true);
});

test("tokens from before the option, and anything unreadable, count as remembered", () => {
  assert.equal(tokenRemembered(token({ sub: "u1" })), true);
  assert.equal(tokenRemembered("not-a-token"), true);
  assert.equal(tokenRemembered("a.@@@.c"), true);
  assert.equal(tokenRemembered(""), true);
});
