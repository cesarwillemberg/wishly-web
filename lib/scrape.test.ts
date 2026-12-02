import assert from "node:assert/strict";
import test from "node:test";

import {
  conciseScrapeMessage,
  offerScrapeRetry,
  PENDING_POLL_INTERVAL_MS,
  PENDING_POLL_MS,
  pendingPollInterval,
  type PendingPollClock,
} from "./scrape.ts";

test("collapses a blocked scrape into one sentence", () => {
  const message = conciseScrapeMessage(
    "A loja bloqueou a leitura. Mantivemos a foto que já estava salva.",
  );
  assert.equal(message.includes("Mantivemos"), false);
  assert.equal(offerScrapeRetry("failed", message), true);
  assert.equal(offerScrapeRetry("ok", message), false);
  assert.equal(offerScrapeRetry("partial", "Atualizamos o preço."), false);
});

test("polls pending items and stops after the window", () => {
  const clock: { current: PendingPollClock } = { current: null };
  const items = [{ id: "a", status: "pending", updatedAt: "t1" }];
  assert.equal(pendingPollInterval(items, clock, 0), PENDING_POLL_INTERVAL_MS);
  assert.equal(pendingPollInterval(items, clock, PENDING_POLL_MS), PENDING_POLL_INTERVAL_MS);
  assert.equal(pendingPollInterval(items, clock, PENDING_POLL_MS + 1), false);
  assert.equal(pendingPollInterval([{ ...items[0], status: "ok" }], clock, 1), false);
  assert.equal(clock.current, null);
});

test("restarts polling when a new item or a refresh is pending after a timeout", () => {
  const clock: { current: PendingPollClock } = { current: null };
  const stuck = { id: "a", status: "pending", updatedAt: "t1" };
  pendingPollInterval([stuck], clock, 0);
  assert.equal(pendingPollInterval([stuck], clock, 100_000), false);
  const added = { id: "b", status: "pending", updatedAt: "t2" };
  assert.equal(pendingPollInterval([stuck, added], clock, 100_000), PENDING_POLL_INTERVAL_MS);
  assert.equal(pendingPollInterval([stuck, added], clock, 200_001), false);
  const refreshed = { ...stuck, updatedAt: "t3" };
  assert.equal(pendingPollInterval([refreshed, added], clock, 200_001), PENDING_POLL_INTERVAL_MS);
});
