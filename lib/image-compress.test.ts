import assert from "node:assert/strict";
import test from "node:test";

import sharp from "sharp";

import { compressImage, MAX_EDGE } from "./image-compress.ts";

const WEBP_ACCEPT = "image/avif,image/webp,image/apng,image/*,*/*;q=0.8";

async function jpeg(width: number, height: number): Promise<ArrayBuffer> {
  const buffer = await sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 80, b: 40 } },
  })
    .jpeg()
    .toBuffer();
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

async function webp(width: number, height: number): Promise<ArrayBuffer> {
  const buffer = await sharp({
    create: { width, height, channels: 3, background: { r: 10, g: 120, b: 200 } },
  })
    .webp()
    .toBuffer();
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
}

test("a JPEG becomes WebP, never AVIF, even when the browser accepts AVIF", async () => {
  const result = await compressImage(await jpeg(1200, 900), "image/jpeg", WEBP_ACCEPT);
  assert.ok(result);
  assert.equal(result.type, "image/webp");
  assert.equal((await sharp(result.body).metadata()).format, "webp");
});

test("the longest edge is cut to MAX_EDGE and small images are not enlarged", async () => {
  const big = await compressImage(await jpeg(3000, 1500), "image/jpeg", WEBP_ACCEPT);
  assert.ok(big);
  const bigInfo = await sharp(big.body).metadata();
  assert.equal(bigInfo.width, MAX_EDGE);
  assert.equal(bigInfo.height, MAX_EDGE / 2);

  const small = await compressImage(await jpeg(300, 200), "image/jpeg", WEBP_ACCEPT);
  assert.ok(small);
  const smallInfo = await sharp(small.body).metadata();
  assert.equal(smallInfo.width, 300);
  assert.equal(smallInfo.height, 200);
});

test("a client that does not list WebP gets the original", async () => {
  assert.equal(await compressImage(await jpeg(400, 300), "image/jpeg", "image/png,*/*"), null);
  assert.equal(await compressImage(await jpeg(400, 300), "image/jpeg", ""), null);
});

test("SVG and non-image answers are left alone", async () => {
  assert.equal(await compressImage(new ArrayBuffer(8), "image/svg+xml", WEBP_ACCEPT), null);
  assert.equal(await compressImage(new ArrayBuffer(8), "text/html", WEBP_ACCEPT), null);
});

test("a WebP that already fits is sent as it is; a larger one is resized", async () => {
  assert.equal(await compressImage(await webp(500, 400), "image/webp", WEBP_ACCEPT), null);
  const resized = await compressImage(await webp(2000, 1000), "image/webp", WEBP_ACCEPT);
  assert.ok(resized);
  assert.equal((await sharp(resized.body).metadata()).width, MAX_EDGE);
});
