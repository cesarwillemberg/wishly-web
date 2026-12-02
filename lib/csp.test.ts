import assert from "node:assert/strict";
import test from "node:test";
import { contentSecurityPolicy } from "./csp.ts";

function directives(policy: string) {
  return new Map(
    policy.split("; ").map((part) => {
      const [name, ...values] = part.split(" ");
      return [name, values] as const;
    }),
  );
}

test("production policy keeps the site to its own origin and the analytics vendors", () => {
  const policy = directives(contentSecurityPolicy());
  assert.deepEqual(policy.get("default-src"), ["'self'"]);
  assert.deepEqual(policy.get("object-src"), ["'none'"]);
  assert.deepEqual(policy.get("frame-ancestors"), ["'none'"]);
  assert.deepEqual(policy.get("form-action"), ["'self'"]);
  assert.deepEqual(policy.get("base-uri"), ["'self'"]);
  const scripts = policy.get("script-src") ?? [];
  assert.ok(scripts.includes("https://www.googletagmanager.com"));
  assert.ok(scripts.includes("https://connect.facebook.net"));
  assert.ok(scripts.includes("https://*.clarity.ms"));
  assert.equal(scripts.includes("'unsafe-eval'"), false);
  assert.equal(scripts.includes("https://va.vercel-scripts.com"), false);
  assert.equal(scripts.includes("*"), false);
  assert.equal(scripts.includes("https:"), false);
});

test("development policy allows eval and the HMR socket", () => {
  const policy = directives(contentSecurityPolicy(true));
  assert.ok(policy.get("script-src")?.includes("'unsafe-eval'"));
  assert.ok(policy.get("script-src")?.includes("https://va.vercel-scripts.com"));
  assert.ok(policy.get("connect-src")?.includes("ws:"));
});
