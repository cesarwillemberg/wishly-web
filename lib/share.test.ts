import assert from "node:assert/strict";
import test from "node:test";

import { parseSharedLink } from "./share.ts";

test("uses the url and title parameters as sent by the bookmarklet", () => {
  assert.deepEqual(parseSharedLink({ url: "https://loja.com/p/1", title: "Fone" }), {
    url: "https://loja.com/p/1",
    title: "Fone",
  });
});

test("finds the link inside text when the share sheet sends no url", () => {
  assert.deepEqual(parseSharedLink({ text: "Veja isto https://loja.com/p/1?a=1&b=2" }), {
    url: "https://loja.com/p/1?a=1&b=2",
    title: "Veja isto",
  });
});

test("keeps an explicit title and drops punctuation after the link", () => {
  assert.deepEqual(parseSharedLink({ title: "Cafeteira", text: "Olha (https://loja.com/c)." }), {
    url: "https://loja.com/c",
    title: "Cafeteira",
  });
});

test("does not leave the sentence period in the title", () => {
  assert.deepEqual(parseSharedLink({ text: "Olha isso https://loja.com/c." }), {
    url: "https://loja.com/c",
    title: "Olha isso",
  });
});

test("returns an empty url when nothing looks like a web link", () => {
  assert.equal(parseSharedLink({ url: "javascript:alert(1)", text: "ftp://x" }).url, "");
  assert.equal(parseSharedLink({}).url, "");
});

test("takes the first value of a repeated parameter and caps the title", () => {
  const result = parseSharedLink({
    url: ["https://a.com/1", "https://b.com/2"],
    title: "x".repeat(300),
  });
  assert.equal(result.url, "https://a.com/1");
  assert.equal(result.title.length, 200);
});
