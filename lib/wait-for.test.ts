import assert from "node:assert/strict";
import test from "node:test";

import { waitFor } from "./wait-for.ts";

test("resolves at once when the check already passes", async () => {
  let calls = 0;
  const found = await waitFor(() => {
    calls += 1;
    return true;
  });
  assert.equal(found, true);
  assert.equal(calls, 1);
});

test("keeps checking until the check passes", async () => {
  let calls = 0;
  const found = await waitFor(() => ++calls >= 3, { timeoutMs: 500, intervalMs: 5 });
  assert.equal(found, true);
  assert.equal(calls, 3);
});

test("gives up after the timeout", async () => {
  const startedAt = Date.now();
  const found = await waitFor(() => false, { timeoutMs: 40, intervalMs: 5 });
  assert.equal(found, false);
  assert.ok(Date.now() - startedAt >= 40);
});
