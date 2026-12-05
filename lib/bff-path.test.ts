import assert from "node:assert/strict";
import test from "node:test";

import { allowedBackendPath } from "./bff-path.ts";

test("allows list and item routes and blocks everything else", () => {
  assert.equal(allowedBackendPath(["lists"]), "lists");
  assert.equal(allowedBackendPath(["lists", "abc", "items", "reorder"]), "lists/abc/items/reorder");
  assert.equal(allowedBackendPath(["items", "abc", "image"]), "items/abc/image");
  assert.equal(allowedBackendPath(["auth", "login"]), null);
  assert.equal(allowedBackendPath(["lists", "..", "items"]), null);
});

test("allows reserving and releasing an item as a signed-in member, and nothing deeper", () => {
  assert.equal(
    allowedBackendPath(["items", "item-id", "reservation"]),
    "items/item-id/reservation",
  );
  assert.equal(allowedBackendPath(["items", "item-id", "reservation", "extra"]), null);
  assert.equal(allowedBackendPath(["items", "item-id", "claims"]), null);
});

test("allows only collaboration administration paths", () => {
  assert.equal(
    allowedBackendPath(["lists", "list-id", "email-invites"]),
    "lists/list-id/email-invites",
  );
  assert.equal(
    allowedBackendPath(["lists", "list-id", "email-invites", "invite-id", "resend"]),
    "lists/list-id/email-invites/invite-id/resend",
  );
  assert.equal(
    allowedBackendPath(["lists", "list-id", "email-invites", "invite-id"]),
    "lists/list-id/email-invites/invite-id",
  );
  assert.equal(allowedBackendPath(["lists", "list-id", "members"]), "lists/list-id/members");
  assert.equal(
    allowedBackendPath(["lists", "list-id", "members", "member-id"]),
    "lists/list-id/members/member-id",
  );
  assert.equal(
    allowedBackendPath(["lists", "list-id", "invites", "editor", "regenerate"]),
    "lists/list-id/invites/editor/regenerate",
  );
  assert.equal(allowedBackendPath(["lists", "list-id", "share"]), "lists/list-id/share");
  assert.equal(
    allowedBackendPath(["lists", "list-id", "share", "regenerate"]),
    "lists/list-id/share/regenerate",
  );
  assert.equal(allowedBackendPath(["lists", "list-id", "leave"]), "lists/list-id/leave");
  assert.equal(
    allowedBackendPath(["invites", "secret-token", "accept"]),
    "invites/secret-token/accept",
  );
});

test("does not allow unrelated or malformed collaboration paths", () => {
  assert.equal(
    allowedBackendPath(["lists", "list-id", "email-invites", "invite-id", "delete"]),
    null,
  );
  assert.equal(allowedBackendPath(["lists", "list-id", "members", "member-id", "role"]), null);
  assert.equal(allowedBackendPath(["invites", "secret-token", "preview"]), null);
  assert.equal(allowedBackendPath(["lists", "list-id", "admin"]), null);
  assert.equal(allowedBackendPath(["lists", "%2e%2e", "items"]), null);
});

test("allows the organizer's secret Santa routes and linking a list, nothing else", () => {
  assert.equal(allowedBackendPath(["secret-santa", "groups"]), "secret-santa/groups");
  assert.equal(allowedBackendPath(["secret-santa", "groups", "g1"]), "secret-santa/groups/g1");
  for (const tail of ["participants", "exclusions", "draw", "reopen"]) {
    assert.equal(
      allowedBackendPath(["secret-santa", "groups", "g1", tail]),
      `secret-santa/groups/g1/${tail}`,
    );
  }
  assert.equal(
    allowedBackendPath(["secret-santa", "groups", "g1", "participants", "p1", "release"]),
    "secret-santa/groups/g1/participants/p1/release",
  );
  assert.equal(
    allowedBackendPath(["secret-santa", "abcdefghijkm", "me", "list"]),
    "secret-santa/abcdefghijkm/me/list",
  );
  assert.equal(allowedBackendPath(["secret-santa", "groups", "g1", "assignments"]), null);
  assert.equal(allowedBackendPath(["cron", "santa-cleanup"]), null);
});

test("the tied account reaches its own part through the signed-in BFF, never the e-mail", () => {
  for (const tail of [
    ["me"],
    ["me", "viewed"],
    ["me", "wishes"],
    ["me", "wishes", "w1"],
    ["me", "list"],
  ]) {
    const segments = ["secret-santa", "AbCdEfGh2345", ...tail];
    assert.equal(allowedBackendPath(segments), segments.join("/"));
  }
  assert.equal(
    allowedBackendPath(["secret-santa", "groups", "g1", "me"]),
    "secret-santa/groups/g1/me",
  );
  assert.equal(allowedBackendPath(["secret-santa", "AbCdEfGh2345", "me", "email"]), null);
  assert.equal(
    allowedBackendPath(["secret-santa", "AbCdEfGh2345", "me", "wishes", "w1", "x"]),
    null,
  );
});

test("a signed-in person may pick a name, join, and save or remove it on the account", () => {
  for (const tail of [["claim"], ["join"], ["me", "account"]]) {
    const segments = ["secret-santa", "AbCdEfGh2345", ...tail];
    assert.equal(allowedBackendPath(segments), segments.join("/"));
  }
  // Only for a real group slug: 12 base58 characters (no 0, O, I or l).
  assert.equal(allowedBackendPath(["secret-santa", "curto", "claim"]), null);
  assert.equal(allowedBackendPath(["secret-santa", "AbCdEfGh234O", "join"]), null);
  assert.equal(allowedBackendPath(["secret-santa", "AbCdEfGh2345", "me", "account", "x"]), null);
  assert.equal(allowedBackendPath(["secret-santa", "AbCdEfGh2345", "assignments"]), null);
});

test("allows reading the account's events", () => {
  assert.equal(allowedBackendPath(["me", "events"]), "me/events");
  assert.equal(allowedBackendPath(["me", "events", "e1"]), null);
});

test("allows reading the account's plan and nothing under it", () => {
  assert.equal(allowedBackendPath(["me", "plan"]), "me/plan");
  assert.equal(allowedBackendPath(["me", "plan", "editable-lists"]), "me/plan/editable-lists");
  assert.equal(allowedBackendPath(["me", "plan", "anything"]), null);
  assert.equal(allowedBackendPath(["me", "email"]), null);
  assert.equal(allowedBackendPath(["me", "password"]), null);
});

test("allows the four billing routes, never the Stripe webhook", () => {
  for (const tail of ["offers", "checkout", "portal", "sync"]) {
    assert.equal(allowedBackendPath(["billing", tail]), `billing/${tail}`);
  }
  assert.equal(allowedBackendPath(["billing", "webhook"]), null);
  assert.equal(allowedBackendPath(["billing"]), null);
  assert.equal(allowedBackendPath(["billing", "checkout", "x"]), null);
});

test("allows the organizer's custom event routes and a guest's own answer, nothing else", () => {
  for (const tail of [
    [],
    ["e1"],
    ["e1", "publish"],
    ["e1", "close"],
    ["e1", "reopen"],
    ["e1", "list"],
    ["e1", "list", "new"],
    ["e1", "guests", "g1"],
    ["e1", "guests", "g1", "message"],
  ]) {
    const segments = ["events", ...tail];
    assert.equal(allowedBackendPath(segments), segments.join("/"));
  }
  for (const tail of [["guests"], ["me"], ["me", "account"]]) {
    const segments = ["event-pages", "AbCdEfGh2345", ...tail];
    assert.equal(allowedBackendPath(segments), segments.join("/"));
  }
  assert.equal(allowedBackendPath(["events", "e1", "guests"]), null);
  assert.equal(allowedBackendPath(["event-pages", "curto", "guests"]), null);
  assert.equal(allowedBackendPath(["event-pages", "AbCdEfGh2345"]), null);
  assert.equal(allowedBackendPath(["cron", "event-digest"]), null);
});
