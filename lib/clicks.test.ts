import assert from "node:assert/strict";
import test from "node:test";

import { CLICK_PATH, clickBody } from "./clicks.ts";
import { buyHref, parseItem, parsePublicShareSnapshot } from "./domain.ts";

test("a click names only the item and where it came from", () => {
  assert.deepEqual(JSON.parse(clickBody("i1", "public")), { item_id: "i1", source: "public" });
  assert.equal(CLICK_PATH, "/api/public/clicks");
});

test("the buy link is the API's affiliate link, or the saved one, and never a bad link", () => {
  assert.equal(
    buyHref("https://www.amazon.com.br/dp/1?tag=wishly-20", "https://www.amazon.com.br/dp/1"),
    "https://www.amazon.com.br/dp/1?tag=wishly-20",
  );
  assert.equal(buyHref(null, "https://loja.example/p"), "https://loja.example/p");
  assert.equal(buyHref("javascript:alert(1)", "https://loja.example/p"), "https://loja.example/p");
  assert.equal(buyHref(undefined, "https://example.invalid"), null);
  const item = parseItem({
    id: "i1",
    name: "Echo",
    url: "https://www.amazon.com.br/dp/1",
    buy_url: "https://www.amazon.com.br/dp/1?tag=wishly-20",
  });
  assert.equal(item?.url, "https://www.amazon.com.br/dp/1");
  assert.equal(item?.buyUrl, "https://www.amazon.com.br/dp/1?tag=wishly-20");
  const shared = parsePublicShareSnapshot({
    list: { name: "Casa" },
    items: [{ id: "i1", name: "Echo", url: "https://loja.example/p", buy_url: null }],
  });
  assert.equal(shared?.items[0]?.buyUrl, "https://loja.example/p");
});
