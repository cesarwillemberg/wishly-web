// Mede o custo de `compressImage` (tamanho final e tempo) com imagens sintéticas de lojas.
// Uso: node --experimental-strip-types scripts/bench-images.mjs
import sharp from "sharp";

import { compressImage } from "../lib/image-compress.ts";

const RUNS = 5;
const SIZES = [800, 1600, 3000];
const ACCEPTS = [
  ["avif+webp", "image/avif,image/webp,image/*"],
  ["webp", "image/webp,image/*"],
];

// Gradiente suave com ruído leve: se parece mais com uma foto de produto do que ruído puro.
async function photoLike(width, height, format) {
  const raw = Buffer.alloc(width * height * 3);
  let seed = 12345;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      const noise = (seed % 17) - 8;
      const i = (y * width + x) * 3;
      raw[i] = Math.max(0, Math.min(255, (x / width) * 255 + noise));
      raw[i + 1] = Math.max(0, Math.min(255, (y / height) * 255 + noise));
      raw[i + 2] = Math.max(0, Math.min(255, 128 + Math.sin(x / 40) * 60 + noise));
    }
  }
  const base = sharp(raw, { raw: { width, height, channels: 3 } });
  return format === "png" ? base.png().toBuffer() : base.jpeg({ quality: 90 }).toBuffer();
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

const rows = [];
for (const size of SIZES) {
  for (const format of ["jpeg", "png"]) {
    const input = await photoLike(size, Math.round(size * 0.75), format);
    for (const [label, accept] of ACCEPTS) {
      const times = [];
      let out = null;
      for (let run = 0; run < RUNS; run += 1) {
        const start = performance.now();
        out = await compressImage(
          input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength),
          `image/${format}`,
          accept,
        );
        times.push(performance.now() - start);
      }
      rows.push({
        entrada: `${size}px ${format}`,
        accept: label,
        "entrada KB": Math.round(input.length / 1024),
        saida: out ? out.type : "(original)",
        "saida KB": out ? Math.round(out.body.length / 1024) : Math.round(input.length / 1024),
        "mediana ms": Math.round(median(times)),
      });
    }
  }
}
console.table(rows);
