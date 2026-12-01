import assert from "node:assert/strict";
import test from "node:test";

import { allowedPublicBackendPath } from "./public-bff-path.ts";

test("allows only public share, reservation, image, and invite preview routes", () => {
  assert.equal(allowedPublicBackendPath(["share", "share-token"]), "share/share-token");
  assert.equal(
    allowedPublicBackendPath(["share", "share-token", "items", "item-id", "reservation"]),
    "share/share-token/items/item-id/reservation",
  );
  assert.equal(
    allowedPublicBackendPath(["share", "share-token", "items", "item-id", "image"]),
    "share/share-token/items/item-id/image",
  );
  assert.equal(
    allowedPublicBackendPath(["invites", "email-token", "preview"]),
    "invites/email-token/preview",
  );
});

test("accepts seven-character invite codes", () => {
  assert.equal(
    allowedPublicBackendPath(["invites", "Ab12_-3", "preview"]),
    "invites/Ab12_-3/preview",
  );
});

test("rejects traversal, encoded separators, and authenticated endpoints", () => {
  assert.equal(allowedPublicBackendPath(["share", ".."]), null);
  assert.equal(allowedPublicBackendPath(["share", "%2e%2e"]), null);
  assert.equal(allowedPublicBackendPath(["share", "token%2fother"]), null);
  assert.equal(allowedPublicBackendPath(["share", "token", "items", "id", "delete"]), null);
  assert.equal(allowedPublicBackendPath(["lists", "id", "members"]), null);
  assert.equal(allowedPublicBackendPath(["invites", "token", "accept"]), null);
});
