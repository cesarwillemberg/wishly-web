import assert from "node:assert/strict";
import test from "node:test";

import {
  FAQS,
  HOW_IT_WORKS,
  LANDING_FEATURES,
  LANDING_LINKS,
  LANDING_NAV,
  SANTA,
  SPOTLIGHTS,
  faqJsonLd,
  landingPasses,
  landingPlans,
  priceDropText,
} from "./landing.ts";
import { safeNextPath } from "./navigation.ts";
import { PASS_PRICES, PLAN_FEATURES, PLUS_PRICES, yearlySavingsPercent } from "./plans.ts";

test("the plan columns are built from lib/plans.ts", () => {
  const [free, plus] = landingPlans();
  assert.equal(free?.id, "free");
  assert.equal(free?.price, "R$ 0");
  assert.deepEqual(
    free?.features,
    PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.free}`),
  );
  assert.equal(plus?.id, "plus");
  assert.equal(plus?.price, PLUS_PRICES.monthly.label);
  assert.equal(plus?.period, PLUS_PRICES.monthly.period);
  assert.ok(plus?.note?.includes(PLUS_PRICES.yearly.label));
  assert.ok(plus?.note?.includes(`${yearlySavingsPercent()}%`));
  assert.deepEqual(
    plus?.features,
    PLAN_FEATURES.map((feature) => `${feature.label}: ${feature.plus}`),
  );
});

test("the passes show the prices charged for them", () => {
  const passes = landingPasses();
  assert.deepEqual(
    passes.map((pass) => [pass.id, pass.price]),
    [
      ["list", PASS_PRICES.list.label],
      ["santa", PASS_PRICES.santa.label],
    ],
  );
  assert.match(passes[0]!.text, /12 meses/);
});

test("ids and titles are unique, and only the browser extension is marked as coming soon", () => {
  const ids = [
    ...SPOTLIGHTS.map((entry) => entry.id),
    ...LANDING_FEATURES.map((entry) => entry.id),
  ];
  assert.equal(new Set(ids).size, ids.length);
  const titles = [...SPOTLIGHTS, ...LANDING_FEATURES].map((entry) => entry.title);
  assert.equal(new Set(titles).size, titles.length);
  assert.deepEqual(
    LANDING_FEATURES.filter((feature) => feature.soon).map((feature) => feature.id),
    ["extension"],
  );
});

test("there are three steps for lists and three for the secret Santa", () => {
  assert.equal(HOW_IT_WORKS.length, 3);
  assert.equal(SANTA.steps.length, 3);
});

test("the questions answer refunds, card, Pix and guests without an account", () => {
  const all = FAQS.map((faq) => `${faq.question} ${faq.answer}`).join(" ");
  assert.match(all, /7 dias/);
  assert.match(all, /cartão/);
  assert.match(all, /Pix/);
  assert.match(all, /sem conta/);
  assert.ok(all.includes(PLUS_PRICES.monthly.label));
  assert.ok(all.includes(PASS_PRICES.list.label));
  assert.ok(all.includes(PASS_PRICES.santa.label));
  assert.equal(new Set(FAQS.map((faq) => faq.question)).size, FAQS.length);
});

test("the FAQ structured data carries every question and answer", () => {
  const data = faqJsonLd();
  assert.equal(data["@type"], "FAQPage");
  assert.equal(data.mainEntity.length, FAQS.length);
  assert.deepEqual(data.mainEntity[0], {
    "@type": "Question",
    name: FAQS[0]!.question,
    acceptedAnswer: { "@type": "Answer", text: FAQS[0]!.answer },
  });
});

test("the sign-up links keep a destination the sign-up flow accepts", () => {
  for (const href of [LANDING_LINKS.plus, LANDING_LINKS.santa]) {
    const next = new URL(href, "https://wishly.example").searchParams.get("next");
    assert.ok(next);
    assert.equal(safeNextPath(next), next);
  }
  assert.equal(new URL(LANDING_LINKS.plus, "https://wishly.example").pathname, "/cadastro");
  assert.equal(
    new URL(LANDING_LINKS.santa, "https://wishly.example").searchParams.get("next"),
    "/amigo-secreto/novo",
  );
});

test("the header links point to sections of the page", () => {
  for (const entry of LANDING_NAV) assert.match(entry.href, /^#[a-z-]+$/);
});

test("the price drop text follows the API's bell format", () => {
  assert.equal(
    priceDropText("Cafeteira italiana", 159, 129),
    "Cafeteira italiana baixou de R$ 159,00 para R$ 129,00 (-19%).",
  );
  // A drop that passed the bell never shows as 0%.
  assert.equal(priceDropText("Livro", 100, 99.9), "Livro baixou de R$ 100,00 para R$ 99,90 (-1%).");
});
