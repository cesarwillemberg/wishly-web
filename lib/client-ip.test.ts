import assert from "node:assert/strict";
import test from "node:test";
import { clientIpHeaders } from "./client-ip.ts";

const SECRET = "s3cret-value-123456";
const req = (headers: Record<string, string>) => ({ headers: new Headers(headers) });

test("sends nothing without a secret", () => {
  assert.deepEqual(clientIpHeaders(req({ "x-real-ip": "203.0.113.5" }), ""), {});
  assert.deepEqual(clientIpHeaders(req({ "x-real-ip": "203.0.113.5" }), undefined), {});
});

test("forwards the visitor address with the secret", () => {
  const expected = { "x-wishly-proxy-secret": SECRET, "x-wishly-client-ip": "203.0.113.5" };
  assert.deepEqual(clientIpHeaders(req({ "x-real-ip": "203.0.113.5" }), SECRET), expected);
  assert.deepEqual(
    clientIpHeaders(req({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }), SECRET),
    expected,
  );
  assert.equal(
    clientIpHeaders(req({ "x-real-ip": "2001:db8::1" }), SECRET)["x-wishly-client-ip"],
    "2001:db8::1",
  );
});

test("drops missing or malformed addresses", () => {
  assert.deepEqual(clientIpHeaders(req({}), SECRET), {});
  assert.deepEqual(clientIpHeaders(req({ "x-real-ip": "abc" }), SECRET), {});
  assert.deepEqual(clientIpHeaders(req({ "x-real-ip": "1.2.3.4 evil" }), SECRET), {});
});
