import assert from "node:assert/strict";
import test from "node:test";

import {
  STAGGER_MAX,
  flipOffset,
  interpolateAmount,
  onScreen,
  orderSignature,
  prefersReducedMotion,
  staggerAmount,
} from "./motion.ts";

test("orderSignature changes with order and membership, not with anything else", () => {
  const base = orderSignature([
    { key: "a", ids: ["1", "2"] },
    { key: "none", ids: ["3"] },
  ]);
  assert.equal(
    base,
    orderSignature([
      { key: "a", ids: ["1", "2"] },
      { key: "none", ids: ["3"] },
    ]),
  );
  assert.notEqual(
    base,
    orderSignature([
      { key: "a", ids: ["2", "1"] },
      { key: "none", ids: ["3"] },
    ]),
  );
  assert.notEqual(base, orderSignature([{ key: "a", ids: ["1", "2"] }]));
  // An item that moves to another category changes it, even with the same overall order.
  assert.notEqual(
    base,
    orderSignature([
      { key: "a", ids: ["1"] },
      { key: "none", ids: ["2", "3"] },
    ]),
  );
});

test("interpolateAmount goes from one amount to the other in whole cents", () => {
  assert.equal(interpolateAmount(100, 200, 0), 100);
  assert.equal(interpolateAmount(100, 200, 1), 200);
  assert.equal(interpolateAmount(100, 200, 0.5), 150);
  assert.equal(interpolateAmount(10, 10.01, 0.333), 10);
  assert.equal(interpolateAmount(0, 1, 0.12345), 0.12);
  assert.equal(interpolateAmount(500, 120.5, 2), 120.5);
  assert.equal(interpolateAmount(500, 120.5, -1), 500);
});

test("staggerAmount grows with the count and stops at the cap", () => {
  assert.equal(staggerAmount(0), 0);
  assert.equal(staggerAmount(1), 0);
  assert.ok(Math.abs(staggerAmount(3) - 0.06) < 1e-9);
  assert.equal(staggerAmount(500), STAGGER_MAX);
});

test("flipOffset ignores sub-pixel moves and points back to the old place", () => {
  const box = { left: 10, top: 20, width: 100, height: 50 };
  assert.equal(flipOffset(box, { ...box, left: 10.2 }), null);
  assert.deepEqual(flipOffset(box, { ...box, left: 110, top: 220 }), { x: -100, y: -200 });
});

test("onScreen is true when either place is near the viewport", () => {
  const far = { left: 0, top: 5000, width: 100, height: 100 };
  const near = { left: 0, top: 300, width: 100, height: 100 };
  assert.equal(onScreen(far, far, 800), false);
  assert.equal(onScreen(far, near, 800), true);
  assert.equal(onScreen({ ...far, top: -250 }, far, 800), true);
});

test("prefersReducedMotion is false without a window", () => {
  assert.equal(prefersReducedMotion(), false);
});
