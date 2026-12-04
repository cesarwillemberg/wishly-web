import assert from "node:assert/strict";
import test from "node:test";

import {
  parsePlan,
  planLabel,
  PLUS_PRICES,
  showPlanSection,
  usageRows,
  yearlySavingsPercent,
} from "./plans.ts";

const FREE = {
  plan: "free",
  enforced: true,
  legacy: false,
  plus_status: null,
  plus_until: null,
  limits: { own_lists: 2, shared_lists: 1, memberships: 1, santa_groups: 1, santa_people: 8 },
  usage: { own_lists: 2, shared_lists: 0, memberships: 1, santa_groups: 0 },
};

test("reads the plan the API sends and keeps unlimited as null", () => {
  const plan = parsePlan(FREE);
  assert.ok(plan);
  assert.equal(plan.plan, "free");
  assert.equal(plan.limits.ownLists, 2);
  assert.equal(plan.usage.memberships, 1);
  const plus = parsePlan({
    ...FREE,
    plan: "plus",
    plus_status: "active",
    plus_until: "2027-01-01T00:00:00+00:00",
    limits: {
      own_lists: null,
      shared_lists: null,
      memberships: null,
      santa_groups: null,
      santa_people: 100,
    },
  });
  assert.ok(plus);
  assert.equal(plus.limits.ownLists, null);
  assert.equal(plus.limits.santaPeople, 100);
  assert.equal(plus.plusUntil, "2027-01-01T00:00:00+00:00");
  assert.equal(parsePlan(null), null);
  assert.equal(parsePlan({ plan: "gold" })?.plan, "free");
});

test("usage lines say how much is used and when there is no room left", () => {
  const plan = parsePlan(FREE);
  assert.ok(plan);
  const rows = usageRows(plan);
  assert.deepEqual(
    rows.map((row) => [row.label, row.value, row.full]),
    [
      ["Listas suas", "2 de 2", true],
      ["Listas compartilhadas", "0 de 1", false],
      ["Listas de outras pessoas", "1 de 1", true],
      ["Amigo secreto em andamento", "0 de 1", false],
    ],
  );
  assert.equal(rows[0]?.ratio, 1);
  const unlimited = parsePlan({ ...FREE, limits: { santa_people: 100 } });
  assert.ok(unlimited);
  assert.equal(usageRows(unlimited)[0]?.value, "2");
  assert.equal(usageRows(unlimited)[0]?.full, false);
});

test("the plan section waits for the plans to start, except for Plus", () => {
  assert.equal(showPlanSection(parsePlan(FREE)), true);
  assert.equal(showPlanSection(parsePlan({ ...FREE, enforced: false })), false);
  assert.equal(showPlanSection(parsePlan({ ...FREE, enforced: false, plan: "plus" })), true);
  assert.equal(showPlanSection(null), false);
  assert.equal(planLabel("plus"), "Wishly Plus");
  assert.equal(planLabel("free"), "Plano grátis");
});

test("the prices match the ones registered in Stripe", () => {
  assert.equal(PLUS_PRICES.monthly.label, "R$ 11,90");
  assert.equal(PLUS_PRICES.yearly.label, "R$ 91,90");
  assert.equal(yearlySavingsPercent(), 35);
});
