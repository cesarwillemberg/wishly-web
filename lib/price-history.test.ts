import assert from "node:assert/strict";
import test from "node:test";

import { allowedBackendPath } from "./bff-path.ts";
import { chartPoints, historySummary, parsePriceHistory } from "./price-history.ts";

const payload = {
  prices: [
    { price: 599.9, currency: "BRL", checked_at: "2026-11-20T09:00:00+00:00" },
    { price: 549.9, currency: "BRL", checked_at: "2026-11-25T09:00:00+00:00" },
    { price: 579, currency: "BRL", checked_at: "2026-12-01T09:00:00+00:00" },
  ],
  lowest: 549.9,
  highest: 599.9,
};

test("the history is parsed with its lowest and highest price", () => {
  const history = parsePriceHistory(payload);
  assert.equal(history.points.length, 3);
  assert.equal(history.lowest, 549.9);
  assert.equal(history.highest, 599.9);
  assert.deepEqual(history.points[0], {
    price: 599.9,
    currency: "BRL",
    checkedAt: "2026-11-20T09:00:00+00:00",
  });
});

test("broken entries are dropped and a broken payload is an empty history", () => {
  const history = parsePriceHistory({
    prices: [{ price: "x", checked_at: "2026-11-20T09:00:00+00:00" }, { price: 10 }, null],
  });
  assert.deepEqual(history, { points: [], lowest: null, highest: null });
  assert.deepEqual(parsePriceHistory(undefined), { points: [], lowest: null, highest: null });
});

test("lowest and highest are computed when the API leaves them out", () => {
  const history = parsePriceHistory({
    prices: [
      { price: 20, currency: "BRL", checked_at: "2026-11-20T09:00:00+00:00" },
      { price: 10, currency: "BRL", checked_at: "2026-11-21T09:00:00+00:00" },
    ],
  });
  assert.equal(history.lowest, 10);
  assert.equal(history.highest, 20);
});

test("chart points are sorted by date and carry a short label", () => {
  const history = parsePriceHistory({ prices: [...payload.prices].reverse() });
  const points = chartPoints(history.points);
  assert.deepEqual(
    points.map((point) => point.price),
    [599.9, 549.9, 579],
  );
  assert.equal(typeof points[0]?.label, "string");
  assert.notEqual(points[0]?.label, "");
});

test("the summary needs at least two samples to talk about a trend", () => {
  assert.equal(
    historySummary(parsePriceHistory({ prices: [] })),
    "Ainda não há histórico de preço.",
  );
  assert.equal(
    historySummary(
      parsePriceHistory({
        prices: [{ price: 10, currency: "BRL", checked_at: "2026-11-20T09:00:00Z" }],
      }),
    ),
    "Só há uma leitura de preço até agora.",
  );
  assert.equal(
    historySummary(parsePriceHistory(payload)),
    "Menor: R$ 549,90 · Maior: R$ 599,90 · Agora: R$ 579,00",
  );
});

test("the browser may read an item's price history and nothing deeper", () => {
  assert.equal(allowedBackendPath(["items", "item-1", "prices"]), "items/item-1/prices");
  assert.equal(allowedBackendPath(["items", "item-1", "prices", "x"]), null);
});
