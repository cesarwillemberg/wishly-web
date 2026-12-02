import assert from "node:assert/strict";
import test from "node:test";
import { isCrossSite, rejectsCrossSiteJson } from "./cross-site.ts";

const req = (headers: Record<string, string>) => ({ headers: new Headers(headers) });

test("the site's own JSON requests pass", () => {
  assert.equal(rejectsCrossSiteJson(req({ "content-type": "application/json" })), false);
  assert.equal(
    rejectsCrossSiteJson(
      req({ "content-type": "application/json; charset=utf-8", "sec-fetch-site": "same-origin" }),
    ),
    false,
  );
});

test("form-encodable bodies and cross-site requests are refused", () => {
  assert.equal(rejectsCrossSiteJson(req({ "content-type": "text/plain" })), true);
  assert.equal(
    rejectsCrossSiteJson(req({ "content-type": "application/x-www-form-urlencoded" })),
    true,
  );
  assert.equal(rejectsCrossSiteJson(req({})), true);
  assert.equal(
    rejectsCrossSiteJson(
      req({ "content-type": "application/json", "sec-fetch-site": "cross-site" }),
    ),
    true,
  );
});

test("logout refuses only the cross-site marker", () => {
  assert.equal(isCrossSite(req({ "sec-fetch-site": "cross-site" })), true);
  assert.equal(isCrossSite(req({ "sec-fetch-site": "same-origin" })), false);
  assert.equal(isCrossSite(req({})), false);
});
