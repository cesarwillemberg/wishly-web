import assert from "node:assert/strict";
import test from "node:test";
import { redactInsightsUrl } from "./vercel-insights.ts";

const SITE = "https://wishly-web-sigma.vercel.app";

test("share tokens and invite codes are replaced by the route name", () => {
  assert.equal(redactInsightsUrl(`${SITE}/l/AbC_123-xyz`), `${SITE}/l/[token]`);
  assert.equal(redactInsightsUrl(`${SITE}/c/Zx9Yw8v`), `${SITE}/c/[code]`);
  assert.equal(redactInsightsUrl(`${SITE}/l/AbC_123-xyz/extra`), `${SITE}/l/[token]/extra`);
});

test("other paths stay as they are", () => {
  assert.equal(redactInsightsUrl(`${SITE}/`), `${SITE}/`);
  assert.equal(redactInsightsUrl(`${SITE}/list/42/acesso`), `${SITE}/list/42/acesso`);
  assert.equal(redactInsightsUrl(`${SITE}/l`), `${SITE}/l`);
  assert.equal(redactInsightsUrl(`${SITE}/lists/abc`), `${SITE}/lists/abc`);
});

test("only campaign tags survive in the query and the hash is dropped", () => {
  assert.equal(
    redactInsightsUrl(`${SITE}/compartilhar?url=https%3A%2F%2Floja.com%2Fp&text=oi&utm_source=wa`),
    `${SITE}/compartilhar?utm_source=wa`,
  );
  assert.equal(redactInsightsUrl(`${SITE}/entrar?next=%2Fc%2Fsecret`), `${SITE}/entrar`);
  assert.equal(redactInsightsUrl(`${SITE}/#/l/secret-token`), `${SITE}/`);
});

test("a value that is not a URL is returned unchanged", () => {
  assert.equal(redactInsightsUrl("not a url"), "not a url");
});

test("secret Santa slugs are replaced and the personal token in the hash is dropped", () => {
  assert.equal(redactInsightsUrl(`${SITE}/g/AbCdEfGh2345#p=segredo`), `${SITE}/g/[slug]`);
  assert.equal(redactInsightsUrl(`${SITE}/amigo-secreto/abc`), `${SITE}/amigo-secreto/abc`);
  assert.equal(redactInsightsUrl(`${SITE}/e/AbCdEfGh2345`), `${SITE}/e/[slug]`);
});
