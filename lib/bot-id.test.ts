import assert from "node:assert/strict";
import test from "node:test";
import { isBotProtected } from "./bot-id.ts";

test("login, registration and anonymous reservations are protected", () => {
  assert.equal(isBotProtected("POST", "/api/auth/login"), true);
  assert.equal(isBotProtected("post", "/api/auth/register"), true);
  assert.equal(isBotProtected("POST", "/api/public/share/AbC_123-xyz/items/42/reservation"), true);
});

test("the routes that send an e-mail or look up a CEP are protected too", () => {
  assert.equal(isBotProtected("POST", "/api/auth/password/forgot"), true);
  assert.equal(isBotProtected("POST", "/api/auth/verify/resend"), true);
  assert.equal(isBotProtected("GET", "/api/cep/01001000"), true);
  // Typing the code and the reset itself are limited by the API, and a bot check there would only lock people out.
  assert.equal(isBotProtected("POST", "/api/auth/verify"), false);
  assert.equal(isBotProtected("POST", "/api/auth/password/reset"), false);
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

test("claiming or adding a secret Santa name and saving an e-mail are protected", () => {
  assert.equal(isBotProtected("POST", "/api/public/secret-santa/AbCdEfGh2345/claim"), true);
  assert.equal(isBotProtected("POST", "/api/public/secret-santa/AbCdEfGh2345/join"), true);
  assert.equal(isBotProtected("PUT", "/api/public/secret-santa/AbCdEfGh2345/me/email"), true);
  assert.equal(isBotProtected("GET", "/api/public/secret-santa/AbCdEfGh2345/me"), false);
  assert.equal(isBotProtected("POST", "/api/public/secret-santa/AbCdEfGh2345/me/wishes"), false);
  assert.equal(isBotProtected("DELETE", "/api/public/secret-santa/AbCdEfGh2345/me/email"), false);
});
