import assert from "node:assert/strict";
import test from "node:test";

import {
  canEditRole,
  parseEmailInviteResult,
  parseInvitePreview,
  parseList,
  parsePublicShareSnapshot,
} from "./domain.ts";

test("parses member and email-invite creation results", () => {
  const memberResult = parseEmailInviteResult({
    kind: "member",
    members: [
      {
        user_id: "member-1",
        email: "ana@example.com",
        label: "Ana",
        initials: "A",
        role: "editor",
      },
    ],
  });
  assert.equal(memberResult?.kind, "member");
  if (memberResult?.kind === "member") assert.equal(memberResult.members[0]?.role, "editor");

  const inviteResult = parseEmailInviteResult({
    kind: "invite",
    invite: {
      id: "invite-1",
      email: "ana@example.com",
      role: "viewer",
      expires_at: "2026-12-04T00:00:00Z",
      status: "pending",
      created_at: "2026-11-27T00:00:00Z",
    },
  });
  assert.equal(inviteResult?.kind, "invite");
  if (inviteResult?.kind === "invite") {
    assert.deepEqual(inviteResult.invite, {
      id: "invite-1",
      email: "ana@example.com",
      role: "viewer",
      expiresAt: "2026-12-04T00:00:00Z",
      status: "pending",
      createdAt: "2026-11-27T00:00:00Z",
    });
  }
});

test("parses public invite previews without exposing recipient email", () => {
  const preview = parseInvitePreview({
    kind: "email",
    list_id: "list-1",
    list_name: "Viagem",
    role: "editor",
    expires_at: "2026-12-04T00:00:00Z",
    email: "must-not-be-returned@example.com",
  });
  assert.deepEqual(preview, {
    kind: "email",
    listId: "list-1",
    listName: "Viagem",
    role: "editor",
    expiresAt: "2026-12-04T00:00:00Z",
  });
  assert.equal(preview && "email" in preview, false);
});

test("normalizes list links and defaults unknown roles to viewer", () => {
  const list = parseList({
    id: "list-1",
    name: "Viagem",
    role: "unknown-role",
    invite_editor_url: "https://example.com/c/editor",
    invite_viewer_url: "https://example.com/c/viewer",
    share_path: "/l/share-token",
    short_url: "https://example.com/s/abc1234",
  });
  assert.equal(list?.role, "viewer");
  assert.equal(list?.inviteEditorUrl, "https://example.com/c/editor");
  assert.equal(list?.inviteViewerUrl, "https://example.com/c/viewer");
  assert.equal(list?.sharePath, "/l/share-token");
  assert.equal(list?.shortUrl, "https://example.com/s/abc1234");
  assert.equal(parseList({ id: "list-2", name: "Lista" })?.role, "viewer");
  assert.equal(canEditRole("unknown-role"), false);
});

test("parses a public share snapshot into the normalized item contract", () => {
  assert.deepEqual(
    parsePublicShareSnapshot({
      list: { name: "Viagem" },
      categories: [{ id: "category-1", name: "Roupas", position: 0 }],
      items: [
        {
          id: "item-1",
          name: "Mala",
          image_url: "https://example.com/mala.jpg",
          price: 99,
          currency: "BRL",
          status: "ok",
          category_id: "category-1",
          purchased: false,
          reserved: true,
          reserved_by_me: true,
        },
      ],
    }),
    {
      listName: "Viagem",
      categories: [{ id: "category-1", name: "Roupas", position: 0 }],
      items: [
        {
          id: "item-1",
          name: "Mala",
          imageUrl: "https://example.com/mala.jpg",
          price: 99,
          currency: "BRL",
          status: "ok",
          categoryId: "category-1",
          purchased: false,
          reserved: true,
          reservedByMe: true,
        },
      ],
    },
  );
});
