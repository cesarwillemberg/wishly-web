import assert from "node:assert/strict";
import test from "node:test";

import { parseItem } from "./domain.ts";
import { reservationActions, reservationText } from "./reservation.ts";

test("a viewer can reserve a free item and release only their own reservation", () => {
  assert.deepEqual(reservationActions({ canEdit: false, reserved: false, reservedByMe: false }), {
    canReserve: true,
    canRelease: false,
  });
  assert.deepEqual(reservationActions({ canEdit: false, reserved: true, reservedByMe: true }), {
    canReserve: false,
    canRelease: true,
  });
  assert.deepEqual(reservationActions({ canEdit: false, reserved: true, reservedByMe: false }), {
    canReserve: false,
    canRelease: false,
  });
});

test("owners and editors never reserve but can release any reservation", () => {
  assert.deepEqual(reservationActions({ canEdit: true, reserved: false, reservedByMe: false }), {
    canReserve: false,
    canRelease: false,
  });
  assert.deepEqual(reservationActions({ canEdit: true, reserved: true, reservedByMe: false }), {
    canReserve: false,
    canRelease: true,
  });
});

test("the reservation text only names people the backend revealed", () => {
  assert.equal(
    reservationText({ reserved: false, reservedByMe: false, reservedLabel: null }),
    null,
  );
  assert.equal(
    reservationText({ reserved: true, reservedByMe: true, reservedLabel: "Bia" }),
    "Você marcou este item",
  );
  assert.equal(
    reservationText({ reserved: true, reservedByMe: false, reservedLabel: "Carla" }),
    "Reservado por Carla",
  );
  assert.equal(
    reservationText({ reserved: true, reservedByMe: false, reservedLabel: null }),
    "Reservado",
  );
});

test("items keep the reservation fields the API returns", () => {
  const item = parseItem({
    id: "item-1",
    name: "Cafeteira",
    reserved: true,
    reserved_label: "Carla",
    reserved_by_me: false,
  });
  assert.equal(item?.reserved, true);
  assert.equal(item?.reservedLabel, "Carla");
  assert.equal(item?.reservedByMe, false);
  const free = parseItem({ id: "item-2", name: "Fone" });
  assert.equal(free?.reserved, false);
  assert.equal(free?.reservedLabel, null);
  assert.equal(free?.reservedByMe, false);
});
