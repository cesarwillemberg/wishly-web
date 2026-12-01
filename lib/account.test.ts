import assert from "node:assert/strict";
import test from "node:test";

import { toSessionUser } from "./api/parse.ts";
import { allowedBackendPath } from "./bff-path.ts";
import { avatarSrc, cleanDisplayName, emailChangeError, passwordChangeError } from "./account.ts";

test("the display name collapses spaces, may be cleared and stops at 80 characters", () => {
  assert.deepEqual(cleanDisplayName("  Ana   Maria  "), { ok: true, value: "Ana Maria" });
  assert.deepEqual(cleanDisplayName("   "), { ok: true, value: null });
  assert.deepEqual(cleanDisplayName("a".repeat(80)), { ok: true, value: "a".repeat(80) });
  assert.deepEqual(cleanDisplayName("a".repeat(81)), {
    ok: false,
    message: "O nome pode ter no máximo 80 caracteres.",
  });
});

test("changing the e-mail needs a valid new address, a different one, and the password", () => {
  assert.equal(
    emailChangeError("ana@example.com", "sem-arroba", "senha-ok-123"),
    "Informe um e-mail válido.",
  );
  assert.equal(
    emailChangeError("ana@example.com", " ANA@example.com ", "senha-ok-123"),
    "Esse já é o seu e-mail.",
  );
  assert.equal(
    emailChangeError("ana@example.com", "bia@example.com", ""),
    "Informe a senha atual.",
  );
  assert.equal(emailChangeError("ana@example.com", "bia@example.com", "senha-ok-123"), null);
});

test("changing the password needs the current one and a different valid new one", () => {
  assert.equal(passwordChangeError("", "nova-senha-1"), "Informe a senha atual.");
  assert.equal(
    passwordChangeError("atual-123", "curta"),
    "A senha precisa ter pelo menos 8 caracteres.",
  );
  assert.equal(
    passwordChangeError("atual-123", "atual-123"),
    "Escolha uma senha diferente da atual.",
  );
  assert.equal(passwordChangeError("atual-123", "nova-senha-1"), null);
});

test("the avatar address goes through the BFF and changes when the photo changes", () => {
  assert.equal(avatarSrc({ id: "u1", hasAvatar: false, avatarAt: null }), null);
  assert.equal(
    avatarSrc({ id: "u1", hasAvatar: true, avatarAt: "2026-12-01T10:00:00+00:00" }),
    "/api/bff/users/u1/avatar?v=2026-12-01T10%3A00%3A00%2B00%3A00",
  );
  assert.equal(
    avatarSrc({ id: "u1", hasAvatar: true, avatarAt: null }),
    "/api/bff/users/u1/avatar",
  );
});

test("the session user keeps the photo and the alert preference", () => {
  const user = toSessionUser({
    id: "u1",
    email: "ana@example.com",
    displayName: null,
    hasAvatar: true,
    avatarAt: "v1",
    emailPriceAlerts: false,
    createdAt: null,
  });
  assert.equal(user.hasAvatar, true);
  assert.equal(user.avatarAt, "v1");
  assert.equal(user.emailPriceAlerts, false);
});

test("the browser may edit the profile and photo, but never the credentials", () => {
  assert.equal(allowedBackendPath(["me"]), "me");
  assert.equal(allowedBackendPath(["me", "avatar"]), "me/avatar");
  assert.equal(allowedBackendPath(["users", "u1", "avatar"]), "users/u1/avatar");
  // E-mail and password changes return a new JWT, so they only run in dedicated route handlers.
  assert.equal(allowedBackendPath(["me", "email"]), null);
  assert.equal(allowedBackendPath(["me", "password"]), null);
  assert.equal(allowedBackendPath(["auth", "me"]), null);
});
