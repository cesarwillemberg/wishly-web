import assert from "node:assert/strict";
import test from "node:test";

import {
  EVENT_TYPES,
  eventHref,
  eventPast,
  eventRoleLabel,
  eventTypeLabel,
  homeEvents,
  parseEvents,
  splitEvents,
  type EventSummary,
} from "./events.ts";

const SLUG = "AbCdEfGh2345";
const NOW = new Date("2026-12-10T12:00:00Z");

function raw(overrides: Record<string, unknown> = {}) {
  return {
    id: "g1",
    kind: "secret_santa",
    kind_label: "Amigo secreto",
    category: null,
    custom_label: null,
    title: "Natal",
    starts_at: null,
    created_at: "2026-12-01T10:00:00+00:00",
    role: "organizer",
    status: "draft",
    status_label: "Aguardando o sorteio",
    detail: "2 de 5 já entraram",
    attention: false,
    public_id: null,
    ...overrides,
  };
}

function event(overrides: Partial<EventSummary> = {}): EventSummary {
  const [parsed] = parseEvents({ events: [raw()] });
  return { ...parsed, ...overrides };
}

test("parses events into camelCase", () => {
  assert.deepEqual(parseEvents({ events: [raw({ starts_at: "2026-12-24T23:00:00+00:00" })] }), [
    {
      id: "g1",
      kind: "secret_santa",
      kindLabel: "Amigo secreto",
      category: null,
      customLabel: null,
      title: "Natal",
      startsAt: "2026-12-24T23:00:00+00:00",
      createdAt: "2026-12-01T10:00:00+00:00",
      role: "organizer",
      status: "draft",
      statusLabel: "Aguardando o sorteio",
      detail: "2 de 5 já entraram",
      attention: false,
      publicId: null,
    },
  ]);
});

test("leaves out unknown kinds, unknown roles and participants without a real slug", () => {
  const events = parseEvents({
    events: [
      raw({ id: "a", kind: "festa" }),
      raw({ id: "b", role: "admin" }),
      raw({ id: "c", role: "participant", public_id: "../x" }),
      raw({ id: "d", role: "participant", public_id: null }),
      raw({ id: "e", role: "participant", public_id: SLUG, attention: true }),
      raw({ id: "f", kind: "vaquinha", category: "vaquinha" }),
      "nope",
    ],
  });
  assert.deepEqual(
    events.map((item) => [item.id, item.attention]),
    [
      ["e", true],
      ["f", false],
    ],
  );
  assert.deepEqual(parseEvents(null), []);
  assert.deepEqual(parseEvents({ events: "x" }), []);
});

test("a public id never reaches an organizer's card", () => {
  const [parsed] = parseEvents({ events: [raw({ public_id: SLUG })] });
  assert.equal(parsed.publicId, null);
});

test("organizers open the panel and participants their part", () => {
  assert.equal(eventHref(event()), "/amigo-secreto/g1");
  assert.equal(eventHref(event({ role: "participant", publicId: SLUG })), `/g/${SLUG}`);
  assert.equal(eventHref(event({ role: "participant", publicId: "curto" })), null);
  assert.equal(eventHref(event({ kind: "cha_de_bebe" })), "/eventos/g1");
  assert.equal(
    eventHref(event({ kind: "cha_de_bebe", role: "participant", publicId: SLUG })),
    `/e/${SLUG}`,
  );
});

test("labels", () => {
  assert.equal(eventTypeLabel(event()), "Amigo secreto");
  assert.equal(eventTypeLabel(event({ customLabel: "Chá revelação" })), "Chá revelação");
  assert.equal(eventTypeLabel(event({ customLabel: "  " })), "Amigo secreto");
  assert.equal(eventRoleLabel("organizer"), "Organizador");
  assert.equal(eventRoleLabel("participant"), "Participante");
});

test("the home page keeps three, leaving out what happened more than a week ago", () => {
  const events = [
    event({ id: "soon", startsAt: "2026-12-12T12:00:00Z" }),
    event({ id: "undated" }),
    event({ id: "yesterday", startsAt: "2026-12-09T12:00:00Z" }),
    event({ id: "week", startsAt: "2026-12-03T12:00:00Z" }),
    event({ id: "old", startsAt: "2026-12-02T12:00:00Z" }),
  ];
  assert.deepEqual(
    homeEvents(events, NOW).map((item) => item.id),
    ["soon", "undated", "yesterday"],
  );
  assert.deepEqual(
    homeEvents(events.slice(3), NOW).map((item) => item.id),
    ["week"],
  );
});

test("the events page splits upcoming (and undated) from past", () => {
  const events = [
    event({ id: "soon", startsAt: "2026-12-12T12:00:00Z" }),
    event({ id: "undated" }),
    event({ id: "old", startsAt: "2026-11-02T12:00:00Z" }),
  ];
  const { upcoming, past } = splitEvents(events, NOW);
  assert.deepEqual(
    upcoming.map((item) => item.id),
    ["soon", "undated"],
  );
  assert.deepEqual(
    past.map((item) => item.id),
    ["old"],
  );
  assert.equal(eventPast(event({ startsAt: "nope" }), NOW), false);
});

test("Criar evento offers every kind, each with its own form", () => {
  const ids = EVENT_TYPES.map((type) => type.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, [
    "secret_santa",
    "cha_de_bebe",
    "aniversario",
    "vaquinha",
    "ajuda",
    "doacao",
    "outro",
  ]);
  assert.deepEqual(
    EVENT_TYPES.map((type) => [type.id, type.href]),
    [
      ["secret_santa", "/amigo-secreto/novo"],
      ["cha_de_bebe", "/eventos/novo/cha_de_bebe"],
      ["aniversario", "/eventos/novo/aniversario"],
      ["vaquinha", "/eventos/novo/vaquinha"],
      ["ajuda", "/eventos/novo/ajuda"],
      ["doacao", "/eventos/novo/doacao"],
      ["outro", "/eventos/novo/outro"],
    ],
  );
  for (const type of EVENT_TYPES) {
    assert.ok(type.label.trim() && type.description.trim(), type.id);
  }
});
