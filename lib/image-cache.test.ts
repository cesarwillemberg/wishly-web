import assert from "node:assert/strict";
import test from "node:test";

import {
  IMMUTABLE,
  itemImageCacheControl,
  NO_STORE,
  PUBLIC_SHORT,
  publicImageCacheControl,
} from "./image-cache.ts";

test("a versioned item image is kept for a year", () => {
  assert.equal(itemImageCacheControl("items/abc/image", "?v=2026-12-02T10%3A00", true), IMMUTABLE);
});

test("an item image without a version or with an error is never stored", () => {
  assert.equal(itemImageCacheControl("items/abc/image", "", true), NO_STORE);
  assert.equal(itemImageCacheControl("items/abc/image", "?v=", true), NO_STORE);
  assert.equal(itemImageCacheControl("items/abc/image", "?v=1", false), NO_STORE);
});

test("only item image paths get the long cache", () => {
  assert.equal(itemImageCacheControl("lists/abc/items", "?v=1", true), NO_STORE);
  assert.equal(itemImageCacheControl("users/abc/avatar", "?v=1", true), NO_STORE);
  assert.equal(itemImageCacheControl("items/abc/image/extra", "?v=1", true), NO_STORE);
});

test("public images are kept only for a few minutes", () => {
  assert.equal(publicImageCacheControl("share/tok/items/it/image", true), PUBLIC_SHORT);
  assert.equal(publicImageCacheControl("share/tok/items/it/image", false), NO_STORE);
  assert.equal(publicImageCacheControl("share/tok", true), NO_STORE);
});

test("a secret Santa list photo gets the short public cache", () => {
  assert.equal(
    publicImageCacheControl("secret-santa/AbCdEfGh2345/items/i1/image", true),
    PUBLIC_SHORT,
  );
  assert.equal(
    publicImageCacheControl("secret-santa/AbCdEfGh2345/items/i1/image", false),
    NO_STORE,
  );
  assert.equal(publicImageCacheControl("secret-santa/AbCdEfGh2345/me", true), NO_STORE);
});
