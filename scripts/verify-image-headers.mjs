// Confere, no build de produção, o que o BFF devolve para a foto de um item:
// formato, tamanho, tempo e Cache-Control. Usa uma API falsa que serve uma foto grande.
// Pré-requisito: `npm run build`. Uso: node scripts/verify-image-headers.mjs
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

import sharp from "sharp";

const API_PORT = 47411;
const WEB_PORT = 3111;
const WEB = `http://127.0.0.1:${WEB_PORT}`;

const photo = await sharp({
  create: { width: 3000, height: 2000, channels: 3, background: { r: 180, g: 90, b: 40 } },
})
  .jpeg({ quality: 92 })
  .toBuffer();

let apiCalls = 0;
const api = createServer((request, response) => {
  apiCalls += 1;
  if (/\/image$/.test(request.url?.split("?")[0] ?? "")) {
    response.writeHead(200, { "content-type": "image/jpeg" });
    response.end(photo);
    return;
  }
  response.writeHead(404, { "content-type": "application/json" });
  response.end("{}");
});
await new Promise((resolve) => api.listen(API_PORT, "127.0.0.1", resolve));

const web = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", `${WEB_PORT}`],
  {
    env: { ...process.env, API_BASE_URL: `http://127.0.0.1:${API_PORT}` },
    stdio: "ignore",
  },
);

async function waitForWeb() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      await fetch(`${WEB}/offline`);
      return;
    } catch {
      await sleep(500);
    }
  }
  throw new Error("o site não subiu");
}

async function probe(label, path, headers) {
  const start = performance.now();
  const response = await fetch(`${WEB}${path}`, { headers });
  const body = Buffer.from(await response.arrayBuffer());
  rows.push({
    caso: label,
    status: response.status,
    tipo: response.headers.get("content-type"),
    KB: Math.round(body.length / 1024),
    ms: Math.round(performance.now() - start),
    "cache-control": response.headers.get("cache-control"),
    vary: response.headers.get("vary"),
  });
}

const rows = [];
try {
  await waitForWeb();
  const cookie = { cookie: "wishly_session=teste" };
  const webp = { accept: "image/avif,image/webp,image/*,*/*;q=0.8" };
  console.log(`original: ${Math.round(photo.length / 1024)} KB (3000x2000 JPEG)`);
  await probe("item, com ?v, aceita webp (1a vez)", "/api/bff/items/abc/image?v=2026-12-02", {
    ...cookie,
    ...webp,
  });
  await probe("item, com ?v, aceita webp (2a vez)", "/api/bff/items/abc/image?v=2026-12-02", {
    ...cookie,
    ...webp,
  });
  await probe("item, sem ?v", "/api/bff/items/abc/image", { ...cookie, ...webp });
  await probe("item, cliente sem webp", "/api/bff/items/abc/image?v=1", {
    ...cookie,
    accept: "image/jpeg",
  });
  await probe("publica, aceita webp", "/api/public/share/token123/items/abc/image", webp);
  console.table(rows);
  console.log(`pedidos que chegaram na API falsa: ${apiCalls}`);
} finally {
  web.kill();
  api.close();
}
