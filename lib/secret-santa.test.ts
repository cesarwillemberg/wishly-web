import assert from "node:assert/strict";
import test from "node:test";
import {
  budgetLabel,
  budgetStatus,
  budgetWarning,
  centsToInput,
  linkedItemCents,
  deleteNotice,
  expectedDeleteAfter,
  formatEventDate,
  formatLongDate,
  inviteMessage,
  isoToLocalInput,
  linkedImageSrc,
  localInputToIso,
  nameKey,
  notViewed,
  parseBudgetInput,
  parseClaim,
  parseGroupList,
  parseOrganizerGroup,
  parsePastedNames,
  parsePublicGroup,
  parseSantaMe,
  participantStatus,
  personalLink,
  remindMessage,
  slugOk,
  waMeHref,
  withOrganizer,
  wishUrlOk,
} from "./secret-santa.ts";

const organizerPayload = {
  id: "g1",
  slug: "AbCdEfGh2345",
  name: "Família",
  event_at: "2026-12-24T23:00:00+00:00",
  budget_min_cents: 5000,
  budget_max_cents: null,
  allow_self_join: true,
  avoid_reciprocal: true,
  status: "drawn",
  draw_version: 2,
  relaxed: false,
  drawn_at: "2026-12-04T10:00:00+00:00",
  delete_after: "2027-02-22T23:00:00+00:00",
  created_at: "2026-12-03T10:00:00+00:00",
  participants: [
    { id: "p1", name: "Ana", claimed: true, viewed: true, has_wishlist: true, is_me: true },
    { id: "p2", name: "Bia", claimed: true, viewed: false, has_wishlist: false },
    { id: "p3", name: "Caio", claimed: false, viewed: false, has_wishlist: false },
    { bad: true },
  ],
  exclusions: [{ giver_id: "p1", receiver_id: "p2" }, { giver_id: "p1" }],
};

test("organizer groups are parsed into camelCase and broken entries are dropped", () => {
  const group = parseOrganizerGroup(organizerPayload);
  assert.ok(group);
  assert.equal(group.eventAt, "2026-12-24T23:00:00+00:00");
  assert.equal(group.budgetMinCents, 5000);
  assert.equal(group.budgetMaxCents, null);
  assert.equal(group.status, "drawn");
  assert.equal(group.drawVersion, 2);
  assert.equal(group.participants.length, 3);
  assert.deepEqual(group.participants[0], {
    id: "p1",
    name: "Ana",
    claimed: true,
    viewed: true,
    hasWishlist: true,
    isMe: true,
  });
  assert.equal(group.participants[1].isMe, false);
  assert.deepEqual(group.exclusions, [{ giverId: "p1", receiverId: "p2" }]);
  assert.equal(parseOrganizerGroup({ id: "x" }), null);
  assert.deepEqual(notViewed(group), ["Bia", "Caio"]);
  assert.equal(participantStatus(group.participants[0], true), "Viu o resultado");
  assert.equal(participantStatus(group.participants[1], true), "Entrou");
  assert.equal(participantStatus(group.participants[2], true), "Ainda não entrou");
});

test("group lists, public groups and the participant view are parsed", () => {
  const groups = parseGroupList({
    groups: [{ ...organizerPayload, joined: 2, total: 3 }, null],
  });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].joined, 2);

  const publicGroup = parsePublicGroup({
    ...organizerPayload,
    participants: [{ id: "p1", name: "Ana", claimed: true }],
  });
  assert.ok(publicGroup);
  assert.deepEqual(publicGroup.participants, [{ id: "p1", name: "Ana", claimed: true }]);

  const me = parseSantaMe({
    me: {
      id: "p1",
      name: "Ana",
      has_email: true,
      wishes: [{ id: "w1", title: "Livro", url: null, price_cents: 4990 }],
      list: null,
      list_id: null,
    },
    group: { ...organizerPayload, participants: [] },
    viewed: false,
    seen_previous_version: true,
    via_account: true,
    receiver: {
      name: "Bia",
      wishes: [],
      list: {
        name: "Casa",
        items: [
          {
            id: "i1",
            name: "Panela",
            url: "https://l.example",
            price: 19.9,
            currency: "BRL",
            image: null,
          },
        ],
      },
    },
  });
  assert.ok(me);
  assert.equal(me.me.hasEmail, true);
  assert.deepEqual(me.me.wishes, [
    { id: "w1", title: "Livro", url: null, buyUrl: null, priceCents: 4990 },
  ]);
  assert.equal(me.seenPreviousVersion, true);
  assert.equal(me.viaAccount, true);
  assert.equal(me.receiver?.name, "Bia");
  assert.equal(me.receiver?.list?.items[0].price, 19.9);
  assert.equal(parseSantaMe({ me: { id: "p1", name: "Ana" } })?.receiver ?? null, null);
});

test("pasted names: one per line, no repeats, no long names, bullets removed", () => {
  const result = parsePastedNames("Ana\n  bia  \n- Caio\n2. Duda\nANA\n\n" + "x".repeat(41), [
    "Edu",
  ]);
  assert.deepEqual(result.names, ["Ana", "bia", "Caio", "Duda"]);
  assert.deepEqual(result.skipped, ["ANA", "x".repeat(41)]);
  assert.deepEqual(parsePastedNames("edu\nFabi", ["Edu"]).names, ["Fabi"]);
  const many = Array.from({ length: 105 }, (_, index) => `P${index}`).join("\n");
  assert.equal(parsePastedNames(many).names.length, 100);
  assert.equal(nameKey("  Ana   Paula "), "ana paula");
});

test("budget input in reais becomes cents", () => {
  assert.deepEqual(parseBudgetInput(""), { ok: true, cents: null });
  assert.deepEqual(parseBudgetInput("50"), { ok: true, cents: 5000 });
  assert.deepEqual(parseBudgetInput("R$ 49,90"), { ok: true, cents: 4990 });
  assert.deepEqual(parseBudgetInput("1.234,56"), { ok: true, cents: 123456 });
  assert.deepEqual(parseBudgetInput("abc"), { ok: false });
  assert.deepEqual(parseBudgetInput("200000"), { ok: false });
  assert.equal(centsToInput(4990), "49,90");
  assert.equal(centsToInput(null), "");
  assert.equal(budgetLabel(5000, 10000), "R$ 50,00 a R$ 100,00");
  assert.equal(budgetLabel(null, 10000), "até R$ 100,00");
  assert.equal(budgetLabel(5000, null), "a partir de R$ 50,00");
  assert.equal(budgetLabel(null, null), null);
});

test("dates are shown in Brasília time and the deletion notice is explicit", () => {
  assert.equal(formatLongDate("2027-02-09T02:00:00+00:00"), "8 de fevereiro de 2027");
  assert.match(formatEventDate("2026-12-24T23:00:00Z"), /^24 de dezembro de 2026.*20:00$/);
  assert.equal(
    deleteNotice("2027-02-22T23:00:00+00:00", true),
    "Este grupo e os dados de todos os participantes serão apagados em 22 de fevereiro de 2027 (60 dias depois do evento).",
  );
  assert.match(deleteNotice("2027-04-02T12:00:00Z", false), /\(120 dias depois da criação\)\.$/);
  assert.equal(
    expectedDeleteAfter("2026-12-24T23:00:00Z"),
    new Date(Date.UTC(2027, 1, 22, 23)).toISOString(),
  );
  const now = new Date(Date.UTC(2026, 11, 3, 12));
  assert.equal(expectedDeleteAfter(null, now), new Date(Date.UTC(2027, 3, 2, 12)).toISOString());
});

test("datetime-local values are Brasília wall-clock time", () => {
  assert.equal(localInputToIso("2026-12-24T20:00"), "2026-12-24T23:00:00Z");
  assert.equal(localInputToIso("2026-12-31T22:30"), "2027-01-01T01:30:00Z");
  assert.equal(localInputToIso(""), null);
  assert.equal(localInputToIso("24/12/2026"), null);
  assert.equal(isoToLocalInput("2026-12-24T23:00:00+00:00"), "2026-12-24T20:00");
  assert.equal(isoToLocalInput(null), "");
});

test("links and ready-made messages", () => {
  const link = "https://wishly.example/g/AbCdEfGh2345";
  assert.equal(personalLink("https://wishly.example", "AbCdEfGh2345", "tok"), `${link}#p=tok`);
  assert.equal(
    inviteMessage("Família", link),
    `Bora pro amigo secreto *Família*! Toque no seu nome: ${link}`,
  );
  assert.equal(waMeHref("oi & tchau"), "https://wa.me/?text=oi%20%26%20tchau");
  assert.match(
    remindMessage("Família", link, ["Ana"]),
    /^Ana, você ainda não viu quem tirou no amigo/,
  );
  assert.match(
    remindMessage("Família", link, ["Ana", "Bia", "Caio"]),
    /^Ana, Bia e Caio, vocês ainda não viram/,
  );
  assert.match(remindMessage("Família", link, []), /^Quem ainda não viu/);
  assert.equal(slugOk("AbCdEfGh2345"), true);
  assert.equal(slugOk("AbCdEfGh234O"), false);
  assert.equal(slugOk("curto"), false);
});

test("linked photos only map to the public BFF image route", () => {
  assert.equal(
    linkedImageSrc("/api/secret-santa/AbCdEfGh2345/items/i1/image?v=abc123&sig=def456"),
    "/api/public/secret-santa/AbCdEfGh2345/items/i1/image?v=abc123&sig=def456",
  );
  assert.equal(linkedImageSrc("https://evil.example/x.jpg"), null);
  assert.equal(linkedImageSrc("/api/items/i1/image?v=1&sig=2"), null);
  assert.equal(linkedImageSrc("/api/secret-santa/S/items/i1/image?v=a%22&sig=b"), null);
  assert.equal(linkedImageSrc(null), null);
});

test("wish links follow the API rules", () => {
  assert.equal(wishUrlOk(""), true);
  assert.equal(wishUrlOk("https://loja.example/p"), true);
  assert.equal(wishUrlOk("javascript:alert(1)"), false);
  assert.equal(wishUrlOk("loja.example"), false);
  assert.equal(wishUrlOk("https://loja.example/a b"), false);
});

test("a price is checked against the group's range but never blocked", () => {
  const range = { min: 5000, max: 10000 };
  assert.equal(budgetStatus(8000, range), "inside");
  assert.equal(budgetStatus(5000, range), "inside");
  assert.equal(budgetStatus(10000, range), "inside");
  assert.equal(budgetStatus(4999, range), "outside");
  assert.equal(budgetStatus(15000, range), "outside");
  assert.equal(budgetStatus(null, range), "unknown");
  assert.equal(budgetStatus(8000, { min: null, max: null }), "unknown");
  assert.equal(budgetStatus(1000, { min: 5000, max: null }), "outside");
  assert.equal(budgetStatus(90000, { min: 5000, max: null }), "inside");
  assert.equal(budgetStatus(90000, { min: null, max: 10000 }), "outside");
  assert.equal(linkedItemCents(599.9, "BRL"), 59990);
  assert.equal(linkedItemCents(59, null), 5900);
  assert.equal(linkedItemCents(20, "USD"), null);
  assert.equal(linkedItemCents(null, "BRL"), null);
  assert.equal(
    budgetWarning(range),
    "Fora do valor combinado (R$ 50,00 a R$ 100,00). Dá para salvar mesmo assim.",
  );
  assert.equal(budgetWarning({ min: null, max: null }), null);
});

test("the organizer joins their own group without being listed twice", () => {
  assert.deepEqual(withOrganizer(["Ana", "Bia"], true, "Olga"), {
    participants: ["Olga", "Ana", "Bia"],
    organizerIndex: 0,
    matched: false,
  });
  assert.deepEqual(withOrganizer(["Ana", "olga  "], true, " Olga"), {
    participants: ["Ana", "olga  "],
    organizerIndex: 1,
    matched: true,
  });
  assert.deepEqual(withOrganizer(["Ana"], false, "Olga"), {
    participants: ["Ana"],
    organizerIndex: null,
    matched: false,
  });
  assert.equal(withOrganizer(["Ana"], true, "  ").organizerIndex, null);
  assert.equal(withOrganizer(["Ana"], true, "x".repeat(41)).organizerIndex, null);
  const full = Array.from({ length: 100 }, (_, index) => `P${index}`);
  assert.equal(withOrganizer(full, true, "Olga").organizerIndex, null);
});

test("a claim carries a token, or null when the name went to the account", () => {
  assert.deepEqual(parseClaim({ token: "tok_1", participant_id: "p1" }), {
    token: "tok_1",
    participantId: "p1",
  });
  assert.deepEqual(parseClaim({ token: null, participant_id: "p1" }), {
    token: null,
    participantId: "p1",
  });
  assert.equal(parseClaim({ token: "", participant_id: "p1" }), null);
  assert.equal(parseClaim({ participant_id: "p1" }), null);
  assert.equal(parseClaim({ token: "tok_1" }), null);
});
