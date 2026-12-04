import assert from "node:assert/strict";
import test from "node:test";

import { acceptInviteAndNavigate, inviteErrorMessage, inviteLoginHref } from "./invite-flow.ts";

test("login continuation keeps a long invite token in the safe same-site next path", () => {
  assert.equal(
    inviteLoginHref("invite_test-token_with-under_score"),
    "/entrar?next=%2Fc%2Finvite_test-token_with-under_score",
  );
});

test("invite failures explain mismatched email and unavailable tokens", () => {
  assert.match(inviteErrorMessage(403), /outro e-mail/);
  assert.match(inviteErrorMessage(404), /expirou ou foi cancelado/);
  assert.match(inviteErrorMessage(410), /expirou ou foi cancelado/);
  assert.match(inviteErrorMessage(402), /Wishly Plus/);
});

test("successful acceptance invalidates list data and navigates to the accepted list", async () => {
  const invalidated: unknown[][] = [];
  const destinations: string[] = [];

  await acceptInviteAndNavigate(
    "invite_test-token_with-under_score",
    async (token) => {
      assert.equal(token, "invite_test-token_with-under_score");
      return { id: "list-mock_42" };
    },
    async (key) => {
      invalidated.push([...key]);
    },
    (path) => destinations.push(path),
  );

  assert.deepEqual(invalidated, [["lists"], ["list", "list-mock_42"]]);
  assert.deepEqual(destinations, ["/list/list-mock_42"]);
});

test("failed acceptance does not invalidate caches or navigate as if successful", async () => {
  let invalidated = false;
  let navigated = false;

  await assert.rejects(
    acceptInviteAndNavigate(
      "invite_test-token_with-under_score",
      async () => {
        throw new Error("forbidden");
      },
      async () => {
        invalidated = true;
      },
      () => {
        navigated = true;
      },
    ),
    /forbidden/,
  );

  assert.equal(invalidated, false);
  assert.equal(navigated, false);
});
