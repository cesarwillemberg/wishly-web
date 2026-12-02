import assert from "node:assert/strict";
import test from "node:test";
import { isBotProtected } from "./bot-id.ts";

test("login, registration and anonymous reservations are protected", () => {
  assert.equal(isBotProtected("POST", "/api/auth/login"), true);
  assert.equal(isBotProtected("post", "/api/auth/register"), true);
  assert.equal(isBotProtected("POST", "/api/public/share/AbC_123-xyz/items/42/reservation"), true);
});

test("reads, releases and other auth routes are not", () => {
  assert.equal(isBotProtected("GET", "/api/auth/login"), false);
  assert.equal(isBotProtected("POST", "/api/auth/logout"), false);
  assert.equal(isBotProtected("POST", "/api/auth/password"), false);
  assert.equal(isBotProtected("DELETE", "/api/public/share/abc/items/42/reservation"), false);
  assert.equal(isBotProtected("GET", "/api/public/share/abc"), false);
  assert.equal(isBotProtected("POST", "/api/bff/items/42/reservation"), false);
  assert.equal(isBotProtected("POST", "/api/auth/login/extra"), false);
});
