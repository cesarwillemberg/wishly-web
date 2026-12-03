import assert from "node:assert/strict";
import test from "node:test";

import type { ListRole, WishList } from "./domain.ts";
import {
  DEFAULT_LIST_NAME,
  EMPTY_ONBOARDING,
  ONBOARDING_DISABLED_KEY,
  TOUR_TARGETS,
  checklistItems,
  checklistProgress,
  isOnboardingDisabled,
  markCategoriesUsed,
  markTourCompleted,
  markTourSeen,
  onboardingKey,
  parseOnboarding,
  readOnboarding,
  setChecklistDismissed,
  tourSelector,
  tourSteps,
  writeOnboarding,
  type OnboardingStorage,
} from "./onboarding.ts";

function memoryStorage(initial: Record<string, string> = {}): OnboardingStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

const broken: OnboardingStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

function list(overrides: Partial<WishList> & { role?: ListRole } = {}): WishList {
  return {
    id: "l1",
    name: "Aniversário",
    shareToken: null,
    inviteEditorUrl: null,
    inviteViewerUrl: null,
    sharePath: null,
    shortUrl: null,
    itemCount: 0,
    unpricedCount: 0,
    totals: [],
    purchasedTotals: [],
    role: "owner",
    collaborative: false,
    members: [],
    budget: null,
    budgetCurrency: null,
    reservationsEnabled: true,
    showReservations: false,
    ...overrides,
  };
}

test("state is stored per account", () => {
  const storage = memoryStorage();
  writeOnboarding(storage, "u1", markTourSeen(EMPTY_ONBOARDING, "home"));
  assert.deepEqual(readOnboarding(storage, "u1").toursSeen, ["home"]);
  assert.deepEqual(readOnboarding(storage, "u2"), EMPTY_ONBOARDING);
  assert.ok(storage.data[onboardingKey("u1")]);
  assert.equal(onboardingKey("u1"), "wishly_onboarding_v1:u1");
});

test("malformed values give the empty state", () => {
  assert.deepEqual(parseOnboarding(null), EMPTY_ONBOARDING);
  assert.deepEqual(parseOnboarding("{nope"), EMPTY_ONBOARDING);
  assert.deepEqual(parseOnboarding("[]"), EMPTY_ONBOARDING);
  assert.deepEqual(parseOnboarding('"text"'), EMPTY_ONBOARDING);
  assert.deepEqual(
    parseOnboarding(
      JSON.stringify({ toursSeen: ["home", "home", "other", 3], tourCompleted: "yes" }),
    ),
    { ...EMPTY_ONBOARDING, toursSeen: ["home"] },
  );
});

test("blocked storage never throws", () => {
  assert.deepEqual(readOnboarding(broken, "u1"), EMPTY_ONBOARDING);
  assert.doesNotThrow(() => writeOnboarding(broken, "u1", EMPTY_ONBOARDING));
  // Nothing could be remembered, so nothing starts on its own.
  assert.equal(isOnboardingDisabled(broken), true);
});

test("the disable key turns onboarding off", () => {
  assert.equal(isOnboardingDisabled(memoryStorage()), false);
  assert.equal(isOnboardingDisabled(memoryStorage({ [ONBOARDING_DISABLED_KEY]: "1" })), true);
});

test("updates keep the same object when nothing changes", () => {
  const seen = markTourSeen(EMPTY_ONBOARDING, "list");
  assert.equal(markTourSeen(seen, "list"), seen);
  const done = markTourCompleted(seen);
  assert.equal(done.tourCompleted, true);
  assert.equal(markTourCompleted(done), done);
  const categories = markCategoriesUsed(done);
  assert.equal(markCategoriesUsed(categories), categories);
  const dismissed = setChecklistDismissed(categories, true);
  assert.equal(dismissed.checklistDismissed, true);
  assert.equal(setChecklistDismissed(dismissed, true), dismissed);
  assert.equal(setChecklistDismissed(dismissed, false).checklistDismissed, false);
  // The original is untouched.
  assert.deepEqual(EMPTY_ONBOARDING.toursSeen, []);
});

test("a new account has nothing done and the create action", () => {
  const items = checklistItems([], EMPTY_ONBOARDING);
  assert.deepEqual(
    items.map((item) => item.id),
    ["create-list", "add-item", "categories", "share", "tour"],
  );
  assert.deepEqual(checklistProgress(items), { done: 0, total: 5 });
  assert.deepEqual(items[0].action, { kind: "create-list" });
  assert.equal(items[1].action.kind, "none");
  assert.equal(items[3].action.kind, "none");
});

test("the list every account starts with does not count as created", () => {
  const fresh = list({ name: DEFAULT_LIST_NAME });
  assert.equal(checklistItems([fresh], EMPTY_ONBOARDING)[0].done, false);
  assert.equal(checklistItems([{ ...fresh, name: "Natal" }], EMPTY_ONBOARDING)[0].done, true);
  assert.equal(checklistItems([fresh, list({ id: "b" })], EMPTY_ONBOARDING)[0].done, true);
  // Adding items to it still counts.
  assert.equal(checklistItems([{ ...fresh, itemCount: 1 }], EMPTY_ONBOARDING)[1].done, true);
});

test("lists of the account tick their items", () => {
  const items = checklistItems(
    [list({ id: "a", itemCount: 2, shareToken: "tok" })],
    markCategoriesUsed(markTourCompleted(EMPTY_ONBOARDING)),
  );
  assert.deepEqual(checklistProgress(items), { done: 5, total: 5 });
  assert.deepEqual(items[1].action, { kind: "link", href: "/list/a" });
  assert.deepEqual(items[3].action, { kind: "link", href: "/list/a/acesso" });
});

test("a list with members counts as shared", () => {
  const items = checklistItems([list({ collaborative: true })], EMPTY_ONBOARDING);
  assert.equal(items.find((item) => item.id === "share")?.done, true);
});

test("lists shared with the account do not count as its own", () => {
  const viewer = list({ id: "v", role: "viewer", itemCount: 4, shareToken: "tok" });
  const items = checklistItems([viewer], EMPTY_ONBOARDING);
  assert.equal(items.find((item) => item.id === "create-list")?.done, false);
  assert.equal(items.find((item) => item.id === "add-item")?.done, false);
  assert.equal(items.find((item) => item.id === "share")?.done, false);
  assert.equal(items.find((item) => item.id === "add-item")?.action.kind, "none");
});

test("an editor's items count, but sharing needs an owned list", () => {
  const editor = list({ id: "e", role: "editor", itemCount: 1, collaborative: true });
  const items = checklistItems([editor], EMPTY_ONBOARDING);
  assert.equal(items.find((item) => item.id === "add-item")?.done, true);
  assert.deepEqual(items.find((item) => item.id === "add-item")?.action, {
    kind: "link",
    href: "/list/e",
  });
  assert.equal(items.find((item) => item.id === "share")?.done, false);
});

test("the home tour opens with a centered welcome", () => {
  const steps = tourSteps("home");
  assert.equal(steps[0].target, null);
  assert.ok(steps.some((step) => step.target === TOUR_TARGETS.newList));
});

test("list tour steps follow the role", () => {
  const targets = (role: ListRole) => tourSteps("list", role).map((step) => step.target);
  assert.deepEqual(targets("owner"), [
    "new-item",
    "categories",
    "filters",
    "access",
    "list-settings",
    "notifications",
  ]);
  assert.deepEqual(targets("editor"), [
    "new-item",
    "categories",
    "filters",
    "access",
    "notifications",
  ]);
  assert.deepEqual(targets("viewer"), ["filters", "access", "notifications"]);
  assert.equal(tourSteps("list", "owner")[3].title, "Compartilhe");
  assert.equal(tourSteps("list", "viewer")[1].title, "Quem participa");
});

test("every step points at a known target", () => {
  const known = new Set<string>(Object.values(TOUR_TARGETS));
  for (const step of [...tourSteps("home"), ...tourSteps("list", "owner")]) {
    if (step.target) assert.ok(known.has(step.target), step.target);
  }
  assert.equal(tourSelector(TOUR_TARGETS.access), '[data-tour="access"]');
});
