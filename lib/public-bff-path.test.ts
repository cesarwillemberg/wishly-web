import assert from "node:assert/strict";
import test from "node:test";

import {
  allowedPublicBackendPath,
  eventGuestPath,
  eventMethodAllowed,
  santaImagePath,
  santaMethodAllowed,
  santaParticipantPath,
} from "./public-bff-path.ts";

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

test("allows counting a click, and nothing under it", () => {
  assert.equal(allowedPublicBackendPath(["clicks"]), "clicks");
  assert.equal(allowedPublicBackendPath(["clicks", "x"]), null);
  assert.equal(allowedPublicBackendPath(["debug", "clicks-report"]), null);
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

const SLUG = "AbCdEfGh2345";

test("allows the public secret Santa routes only for a valid slug", () => {
  const ok = [
    ["secret-santa", SLUG],
    ["secret-santa", SLUG, "claim"],
    ["secret-santa", SLUG, "join"],
    ["secret-santa", SLUG, "me"],
    ["secret-santa", SLUG, "me", "viewed"],
    ["secret-santa", SLUG, "me", "wishes"],
    ["secret-santa", SLUG, "me", "wishes", "w1"],
    ["secret-santa", SLUG, "me", "email"],
    ["secret-santa", SLUG, "me", "list"],
    ["secret-santa", SLUG, "items", "i1", "image"],
  ];
  for (const segments of ok) {
    assert.equal(allowedPublicBackendPath(segments), segments.join("/"), segments.join("/"));
  }
  assert.equal(allowedPublicBackendPath(["secret-santa", "groups"]), null);
  assert.equal(allowedPublicBackendPath(["secret-santa", "curto"]), null);
  // 0, O, I and l are not in the slug alphabet.
  assert.equal(allowedPublicBackendPath(["secret-santa", "AbCdEfGh234O"]), null);
  assert.equal(allowedPublicBackendPath(["secret-santa", SLUG, "me", "secret"]), null);
  assert.equal(allowedPublicBackendPath(["secret-santa", SLUG, "assignments"]), null);
  assert.equal(allowedPublicBackendPath(["secret-santa", SLUG, "items", "i1"]), null);
});

test("each secret Santa path accepts only its methods", () => {
  const base = `secret-santa/${SLUG}`;
  assert.equal(santaMethodAllowed(base, "GET"), true);
  assert.equal(santaMethodAllowed(base, "POST"), false);
  assert.equal(santaMethodAllowed(`${base}/claim`, "POST"), true);
  assert.equal(santaMethodAllowed(`${base}/claim`, "GET"), false);
  assert.equal(santaMethodAllowed(`${base}/me`, "GET"), true);
  assert.equal(santaMethodAllowed(`${base}/me`, "DELETE"), false);
  assert.equal(santaMethodAllowed(`${base}/me/wishes`, "POST"), true);
  assert.equal(santaMethodAllowed(`${base}/me/wishes/w1`, "PATCH"), true);
  assert.equal(santaMethodAllowed(`${base}/me/wishes/w1`, "PUT"), false);
  assert.equal(santaMethodAllowed(`${base}/me/email`, "PUT"), true);
  assert.equal(santaMethodAllowed(`${base}/me/list`, "PUT"), false);
  assert.equal(santaMethodAllowed(`${base}/me/list`, "DELETE"), true);
  assert.equal(santaMethodAllowed(`${base}/items/i1/image`, "GET"), true);
});

test("only participant paths carry the token and only the photo takes a query", () => {
  assert.equal(santaParticipantPath(`secret-santa/${SLUG}/me`), true);
  assert.equal(santaParticipantPath(`secret-santa/${SLUG}/me/wishes/w1`), true);
  assert.equal(santaParticipantPath(`secret-santa/${SLUG}`), false);
  assert.equal(santaParticipantPath(`secret-santa/${SLUG}/claim`), false);
  assert.equal(santaImagePath(`secret-santa/${SLUG}/items/i1/image`), true);
  assert.equal(santaImagePath("share/token/items/i1/image"), false);
});

test("the public event page routes, their methods and the guest token", () => {
  const base = `event-pages/${SLUG}`;
  for (const segments of [
    ["event-pages", SLUG],
    ["event-pages", SLUG, "guests"],
    ["event-pages", SLUG, "me"],
    ["event-pages", SLUG, "items", "i1", "reservation"],
    ["event-pages", SLUG, "items", "i1", "image"],
  ]) {
    assert.equal(allowedPublicBackendPath(segments), segments.join("/"));
  }
  assert.equal(allowedPublicBackendPath(["event-pages", SLUG, "me", "account"]), null);
  assert.equal(allowedPublicBackendPath(["event-pages", "curto"]), null);
  assert.equal(eventMethodAllowed(base, "GET"), true);
  assert.equal(eventMethodAllowed(base, "POST"), false);
  assert.equal(eventMethodAllowed(`${base}/guests`, "POST"), true);
  assert.equal(eventMethodAllowed(`${base}/me`, "PATCH"), true);
  assert.equal(eventMethodAllowed(`${base}/me`, "PUT"), false);
  assert.equal(eventMethodAllowed(`${base}/items/i1/reservation`, "DELETE"), true);
  assert.equal(eventGuestPath(`${base}/me`), true);
  assert.equal(eventGuestPath(`${base}/guests`), false);
});
