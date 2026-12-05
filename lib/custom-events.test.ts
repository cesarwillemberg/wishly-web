import assert from "node:assert/strict";
import test from "node:test";

import {
  EMPTY_FORM,
  eventFormBody,
  eventImageSrc,
  formFromEvent,
  goalRatio,
  parseOrganizerEvent,
  parsePublicEvent,
} from "./custom-events.ts";
import { isoToLocalInput } from "./secret-santa.ts";

const NOW = new Date("2026-12-05T12:00:00Z");

test("a vaquinha needs its goal and a Pix key with name and city", () => {
  const empty = eventFormBody("vaquinha", { ...EMPTY_FORM, title: "Bike" }, NOW);
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.equal(empty.errors.goalText, "Diga para que é a vaquinha.");
    assert.equal(empty.errors.goalCents, "Informe a meta.");
    assert.equal(empty.errors.pixKey, "Informe a chave Pix para receber as contribuições.");
  }
  const noCity = eventFormBody(
    "vaquinha",
    {
      ...EMPTY_FORM,
      title: "Bike",
      fields: { goalText: "Bicicleta", goalCents: "1.500,50" },
      pixKey: "ana@example.com",
      pixName: "Ana",
    },
    NOW,
  );
  assert.equal(noCity.ok, false);
  if (!noCity.ok) assert.equal(noCity.errors.pixCity, "Informe a cidade de quem recebe o Pix.");
});

test("the body carries the kind's fields in snake_case and cents", () => {
  const result = eventFormBody(
    "vaquinha",
    {
      ...EMPTY_FORM,
      title: "  Bike  do Pedro ",
      startsLocal: "2026-12-20T18:30",
      fields: { goalText: "Bicicleta", goalCents: "1.500,50" },
      pixKey: "ana@example.com",
      pixName: "Ana Souza",
      pixCity: "Porto Alegre",
      showGuests: true,
    },
    NOW,
  );
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.body.title, "Bike do Pedro");
    assert.equal(result.body.starts_at, "2026-12-20T21:30:00Z");
    assert.deepEqual(result.body.details, {
      goal_text: "Bicicleta",
      goal_cents: 150050,
      raised_cents: 0,
    });
    assert.equal(result.body.show_guests, true);
    assert.equal(result.body.custom_label, null);
  }
});

test("outro needs its own name and an aniversário needs the person", () => {
  const other = eventFormBody("outro", { ...EMPTY_FORM, title: "Festa" }, NOW);
  assert.equal(!other.ok && other.errors.customLabel, "Diga que tipo de evento é este.");
  const birthday = eventFormBody(
    "aniversario",
    { ...EMPTY_FORM, title: "Festa", fields: { turningAge: "200" } },
    NOW,
  );
  assert.equal(!birthday.ok && birthday.errors.personName, "Informe quem faz aniversário.");
  assert.equal(!birthday.ok && birthday.errors.turningAge, "Informe uma idade entre 0 e 130.");
  const past = eventFormBody(
    "cha_de_bebe",
    { ...EMPTY_FORM, title: "Chá", startsLocal: "2026-11-01T10:00" },
    NOW,
  );
  assert.equal(!past.ok && past.errors.startsAt, "A data do evento já passou.");
});

const ORGANIZER = {
  id: "e1",
  kind: "vaquinha",
  kind_label: "Vaquinha",
  custom_label: null,
  title: "Bike",
  starts_at: "2026-12-20T21:30:00+00:00",
  location: null,
  description: null,
  details: { goal_text: "Bicicleta", goal_cents: 150050, raised_cents: 2000 },
  slug: "AbCdEfGh2345",
  status: "published",
  status_label: "Publicado",
  published_at: "2026-12-05T12:00:00+00:00",
  closed_at: null,
  delete_after: "2027-06-18T21:30:00+00:00",
  created_at: "2026-12-05T12:00:00+00:00",
  updated_at: "2026-12-05T12:00:00+00:00",
  list: null,
  show_guests: false,
  show_messages: false,
  email_digest: true,
  pix: { key: "ana@example.com", key_type: "email", name: "Ana", city: "Porto Alegre" },
  writable: true,
  can_publish: true,
  pass_until: null,
  counts: { going: 1, maybe: 0, not_going: 0 },
  guests: [
    {
      id: "g1",
      name: "Bia",
      answer: "going",
      message: "Oba",
      message_at: null,
      created_at: "x",
      updated_at: "x",
      has_account: false,
    },
  ],
};

test("the organizer's event is parsed and fills the edit form back", () => {
  const event = parseOrganizerEvent(ORGANIZER);
  assert.ok(event);
  assert.equal(event.details.goalCents, 150050);
  assert.equal(event.pix?.keyType, "email");
  assert.equal(event.guests[0]?.name, "Bia");
  const form = formFromEvent(event, isoToLocalInput);
  assert.equal(form.fields.goalCents, "1500,50");
  assert.equal(form.fields.raisedCents, "20");
  assert.equal(form.startsLocal, "2026-12-20T18:30");
  assert.equal(parseOrganizerEvent({ ...ORGANIZER, kind: "festa" }), null);
});

test("public photos only go through the public BFF and progress stays between 0 and 1", () => {
  assert.equal(
    eventImageSrc("/api/event-pages/AbCdEfGh2345/items/i-1/image?v=abc123"),
    "/api/public/event-pages/AbCdEfGh2345/items/i-1/image?v=abc123",
  );
  assert.equal(eventImageSrc("https://evil.example/x.png"), null);
  assert.equal(goalRatio(3000, 2000), 1);
  assert.equal(goalRatio(null, 2000), 0);
  const page = parsePublicEvent({
    slug: "AbCdEfGh2345",
    kind: "cha_de_bebe",
    title: "Chá",
    details: {},
    counts: null,
    guests: null,
    messages: null,
    list: {
      name: "Lista",
      reservations_enabled: true,
      items: [
        { id: "i1", name: "Carrinho", url: "https://loja.example/c", reserved: true, mine: true },
      ],
    },
  });
  assert.equal(page?.counts, null);
  assert.equal(page?.list?.items[0]?.mine, true);
  assert.equal(page?.list?.items[0]?.href, "https://loja.example/c");
});
