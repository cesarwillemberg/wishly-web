import assert from "node:assert/strict";
import test from "node:test";

import {
  canManageSubscription,
  checkoutSessionId,
  DEFAULT_METHOD,
  formatCents,
  isPixYear,
  methodsFor,
  PIX_NOTICE_DAYS,
  PIX_YEAR_STATUS,
  pixYearEnding,
  retryHref,
  isStripeUrl,
  offerPass,
  offerPlus,
  PASS_PRICES,
  passFor,
  livePassRows,
  passSaleMode,
  passTargetHref,
  passTargets,
  parseCheckoutResult,
  parseOffers,
  parsePlan,
  planLabel,
  PLUS_PRICES,
  showPlanSection,
  toggleEditable,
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

test("the account menus offer Plus only to free accounts once the plans are on", () => {
  assert.equal(offerPlus(null), false);
  assert.equal(offerPlus(undefined), false);
  assert.equal(offerPlus(parsePlan({ ...FREE, enforced: false })), false);
  assert.equal(offerPlus(parsePlan({ ...FREE, plan: "plus" })), false);
  assert.equal(offerPlus(parsePlan(FREE)), true);
  assert.equal(offerPlus(parsePlan({ ...FREE, legacy: true })), true);
});

test("the prices match the ones registered in Stripe", () => {
  assert.equal(PLUS_PRICES.monthly.label, "R$ 11,90");
  assert.equal(PLUS_PRICES.yearly.label, "R$ 91,90");
  assert.equal(yearlySavingsPercent(), 35);
});

test("offers keep only the known plans with a price", () => {
  assert.deepEqual(parseOffers(null), { available: false, offers: [] });
  const offers = parseOffers({
    available: true,
    offers: [
      { kind: "plus_monthly", price_cents: 1190, currency: "brl", interval: "month" },
      { kind: "gold", price_cents: 100 },
      { kind: "plus_yearly", price_cents: 0 },
    ],
  });
  assert.deepEqual(offers, {
    available: true,
    offers: [{ kind: "plus_monthly", priceCents: 1190, interval: "month" }],
  });
  assert.equal(parseOffers({ available: true, offers: [] }).available, false);
});

test("prices in cents read like the labels", () => {
  assert.equal(formatCents(1190), "R$ 11,90");
  assert.equal(formatCents(9190), "R$ 91,90");
  assert.equal(formatCents(123456), "R$ 1.234,56");
  assert.equal(formatCents(5), "R$ 0,05");
});

test("only a Stripe session id and Stripe pages are trusted", () => {
  assert.equal(checkoutSessionId("cs_test_a1B2"), "cs_test_a1B2");
  assert.equal(checkoutSessionId(["cs_live_x", "cs_other"]), "cs_live_x");
  for (const bad of [undefined, "", "pi_123", "cs_<script>", "cs_" + "a".repeat(300)]) {
    assert.equal(checkoutSessionId(bad), null);
  }
  assert.equal(isStripeUrl("https://checkout.stripe.com/c/pay/cs_1"), true);
  assert.equal(isStripeUrl("https://billing.stripe.com/p/session/1"), true);
  for (const bad of [
    "http://checkout.stripe.com/c",
    "https://checkout.stripe.com.evil.example/c",
    "https://evil.example/?checkout.stripe.com",
    "javascript:alert(1)",
    42,
  ]) {
    assert.equal(isStripeUrl(bad), false);
  }
});

test("the checkout result says whether the payment is still settling", () => {
  assert.deepEqual(parseCheckoutResult({ pending: true, plan: null }), {
    pending: true,
    plan: null,
    purchase: "plus",
    targetId: null,
    failed: false,
    method: null,
  });
  assert.equal(parseCheckoutResult({ pending: false, plan: FREE })?.plan?.plan, "free");
  assert.equal(parseCheckoutResult({}), null);
});

test("a restricted plan names the lists that stay editable, and the choice stops at the limit", () => {
  const plan = parsePlan({ ...FREE, restricted: true, editable_lists: ["a", "b", 3] });
  assert.ok(plan);
  assert.equal(plan.restricted, true);
  assert.deepEqual(plan.editableLists, ["a", "b"]);
  assert.equal(parsePlan(FREE)?.restricted, false);
  assert.deepEqual(toggleEditable(["a"], "b", 2), ["a", "b"]);
  assert.deepEqual(toggleEditable(["a", "b"], "c", 2), ["a", "b"]);
  assert.deepEqual(toggleEditable(["a", "b"], "a", 2), ["b"]);
});

test("passes are read from the plan, and offered only to free accounts once the plans are on", () => {
  const plan = parsePlan({
    ...FREE,
    passes: [
      { kind: "list", target_id: "l1", expires_at: "2027-12-04T00:00:00+00:00" },
      { kind: "other", target_id: "x", expires_at: "2027-01-01" },
    ],
  });
  assert.ok(plan);
  assert.deepEqual(plan.passes, [
    { kind: "list", targetId: "l1", expiresAt: "2027-12-04T00:00:00+00:00" },
  ]);
  assert.equal(passFor(plan, "list", "l1")?.expiresAt, "2027-12-04T00:00:00+00:00");
  assert.equal(passFor(plan, "santa", "l1"), null);
  assert.equal(offerPass(plan, "list", "l1"), false);
  assert.equal(offerPass(plan, "list", "l2"), true);
  assert.equal(offerPass(parsePlan({ ...FREE, enforced: false }), "list", "l2"), false);
  assert.equal(offerPass(parsePlan({ ...FREE, plan: "plus" }), "list", "l2"), false);
  assert.equal(PASS_PRICES.list.label, "R$ 31,90");
  assert.equal(PASS_PRICES.santa.label, "R$ 16,90");
});

test("the plans page sells passes to free accounts once the plans are on", () => {
  assert.equal(passSaleMode(parsePlan(FREE)), "buy");
  // A legacy account is still free, so it may buy, like offerPass.
  assert.equal(passSaleMode(parsePlan({ ...FREE, legacy: true })), "buy");
  assert.equal(passSaleMode(parsePlan({ ...FREE, plan: "plus" })), "plus");
  assert.equal(passSaleMode(parsePlan({ ...FREE, plan: "plus", enforced: false })), "plus");
  assert.equal(passSaleMode(parsePlan({ ...FREE, enforced: false })), "info");
  assert.equal(passSaleMode(null), "info");
});

test("a pass is offered for own lists and groups without one, in name order", () => {
  const plan = parsePlan({
    ...FREE,
    passes: [
      { kind: "list", target_id: "l3", expires_at: "2027-12-04T00:00:00+00:00" },
      { kind: "santa", target_id: "g2", expires_at: "2027-02-10T00:00:00+00:00" },
    ],
  });
  const lists = [
    { id: "l1", name: "Natal", role: "owner" },
    { id: "l2", name: "casamento", role: "owner" },
    { id: "l3", name: "Chá", role: "owner" },
    { id: "l4", name: "Amigos", role: "editor" },
    { id: "l5", name: "Bebê", role: "viewer" },
  ];
  assert.deepEqual(passTargets(plan, "list", lists), [
    { id: "l2", name: "casamento" },
    { id: "l1", name: "Natal" },
  ]);
  const groups = [
    { id: "g1", name: "Família" },
    { id: "g2", name: "Firma" },
    { id: "g3", name: "Amigos" },
  ];
  assert.deepEqual(passTargets(plan, "santa", groups), [
    { id: "g3", name: "Amigos" },
    { id: "g1", name: "Família" },
  ]);
  assert.deepEqual(passTargets(plan, "list", []), []);
});

test("live passes show what they freed, a generic name while loading, and gone targets", () => {
  const plan = parsePlan({
    ...FREE,
    passes: [
      { kind: "santa", target_id: "g1", expires_at: "2027-02-10T00:00:00+00:00" },
      { kind: "list", target_id: "l/1", expires_at: "2027-12-04T00:00:00+00:00" },
      { kind: "list", target_id: "l9", expires_at: "2027-12-05T00:00:00+00:00" },
    ],
  });
  const loading = livePassRows(plan, undefined, undefined);
  assert.deepEqual(
    loading.map((row) => [row.name, row.href]),
    [
      ["Passe de amigo secreto", null],
      ["Passe de lista", null],
      ["Passe de lista", null],
    ],
  );
  const rows = livePassRows(
    plan,
    [{ id: "l/1", name: "Casa nova" }],
    [{ id: "g1", name: "Firma" }],
  );
  assert.deepEqual(rows, [
    {
      kind: "santa",
      targetId: "g1",
      expiresAt: "2027-02-10T00:00:00+00:00",
      name: "Firma",
      href: "/amigo-secreto/g1",
    },
    {
      kind: "list",
      targetId: "l/1",
      expiresAt: "2027-12-04T00:00:00+00:00",
      name: "Casa nova",
      href: "/list/l%2F1",
    },
    {
      kind: "list",
      targetId: "l9",
      expiresAt: "2027-12-05T00:00:00+00:00",
      name: "Lista excluída",
      href: null,
    },
  ]);
  assert.deepEqual(livePassRows(parsePlan({ ...FREE, passes: [] }), [], []), []);
  assert.deepEqual(livePassRows(null, [], []), []);
});

test("after a pass the return page leads back to what it freed", () => {
  const list = parseCheckoutResult({
    pending: false,
    plan: FREE,
    purchase: "pass_list",
    target_id: "l1",
  });
  assert.ok(list);
  assert.equal(passTargetHref(list), "/list/l1");
  const santa = parseCheckoutResult({
    pending: false,
    plan: FREE,
    purchase: "pass_santa",
    target_id: "g1",
  });
  assert.ok(santa);
  assert.equal(passTargetHref(santa), "/amigo-secreto/g1");
  const plus = parseCheckoutResult({ pending: false, plan: FREE });
  assert.ok(plus);
  assert.equal(plus.purchase, "plus");
  assert.equal(passTargetHref(plus), null);
  const odd = parseCheckoutResult({ pending: false, purchase: "pass_list", target_id: "../x" });
  assert.ok(odd);
  assert.equal(passTargetHref(odd), null);
});

test("the monthly plan is card only; the yearly plan and the passes offer card and Pix", () => {
  assert.equal(DEFAULT_METHOD, "card");
  assert.deepEqual(methodsFor("plus_monthly"), ["card"]);
  assert.deepEqual(methodsFor("plus_yearly"), ["card", "pix"]);
  assert.deepEqual(methodsFor("pass_list"), ["card", "pix"]);
  assert.deepEqual(methodsFor("pass_santa"), ["card", "pix"]);
});

const NOW = new Date("2027-12-01T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function pixYear(daysLeft: number) {
  return parsePlan({
    ...FREE,
    plan: "plus",
    plus_status: "pix_year",
    plus_until: new Date(NOW.getTime() + daysLeft * DAY).toISOString(),
  });
}

test("a Pix year is Plus with the pix_year status, and has no subscription to manage", () => {
  assert.equal(PIX_YEAR_STATUS, "pix_year");
  const pix = pixYear(100);
  assert.ok(pix);
  assert.equal(isPixYear(pix), true);
  assert.equal(canManageSubscription(pix), false);
  const card = parsePlan({ ...FREE, plan: "plus", plus_status: "active" });
  assert.ok(card);
  assert.equal(isPixYear(card), false);
  assert.equal(canManageSubscription(card), true);
  const cancelled = parsePlan({ ...FREE, plus_status: "canceled" });
  assert.ok(cancelled);
  assert.equal(canManageSubscription(cancelled), true);
  const free = parsePlan(FREE);
  assert.ok(free);
  assert.equal(isPixYear(free), false);
  assert.equal(canManageSubscription(free), false);
  const ended = parsePlan({ ...FREE, plan: "free", plus_status: "pix_year" });
  assert.ok(ended);
  assert.equal(isPixYear(ended), false);
  // A Pix year that ran out left no subscription behind: still nothing to manage in the portal.
  assert.equal(canManageSubscription(ended), false);
});

test("the end of a Pix year is announced only in its last 30 days", () => {
  assert.equal(PIX_NOTICE_DAYS, 30);
  const in31 = pixYear(31);
  const in30 = pixYear(30);
  const in1 = pixYear(1);
  const past = pixYear(-1);
  assert.ok(in31 && in30 && in1 && past);
  assert.equal(pixYearEnding(in31, NOW), null);
  assert.equal(pixYearEnding(in30, NOW)?.getTime(), NOW.getTime() + 30 * DAY);
  assert.equal(pixYearEnding(in1, NOW)?.getTime(), NOW.getTime() + DAY);
  assert.equal(pixYearEnding(past, NOW), null);
  const card = parsePlan({
    ...FREE,
    plan: "plus",
    plus_status: "active",
    plus_until: new Date(NOW.getTime() + 10 * DAY).toISOString(),
  });
  assert.ok(card);
  assert.equal(pixYearEnding(card, NOW), null);
});

test("the checkout result says whether a Pix failed and which method was used", () => {
  const failed = parseCheckoutResult({
    pending: false,
    plan: FREE,
    purchase: "pass_santa",
    target_id: "g1",
    failed: true,
    method: "pix",
  });
  assert.ok(failed);
  assert.equal(failed.failed, true);
  assert.equal(failed.method, "pix");
  const card = parseCheckoutResult({ pending: false, plan: FREE, method: "card" });
  assert.equal(card?.method, "card");
  assert.equal(card?.failed, false);
  const absent = parseCheckoutResult({ pending: true, plan: null });
  assert.equal(absent?.failed, false);
  assert.equal(absent?.method, null);
  const odd = parseCheckoutResult({ pending: false, failed: "yes", method: "boleto" });
  assert.equal(odd?.failed, false);
  assert.equal(odd?.method, null);
});

test("trying again leads back to the group or list, or to the plans page", () => {
  const santa = parseCheckoutResult({
    pending: false,
    purchase: "pass_santa",
    target_id: "g1",
    failed: true,
    method: "pix",
  });
  assert.ok(santa);
  assert.equal(retryHref(santa), "/amigo-secreto/g1");
  const list = parseCheckoutResult({ pending: false, purchase: "pass_list", target_id: "l1" });
  assert.ok(list);
  assert.equal(retryHref(list), "/list/l1");
  const plus = parseCheckoutResult({ pending: false, failed: true, method: "pix" });
  assert.ok(plus);
  assert.equal(retryHref(plus), "/plano");
  const odd = parseCheckoutResult({ pending: false, purchase: "pass_list", target_id: "../x" });
  assert.ok(odd);
  assert.equal(retryHref(odd), "/plano");
});
