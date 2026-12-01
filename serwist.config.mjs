// Configurator mode: `next build && serwist build serwist.config.mjs` writes public/sw.js.
import fs from "node:fs";

import { serwist } from "@serwist/next/config";

// The offline page changes with the build, so its revision is the Next.js build id.
function buildId() {
  try {
    return fs.readFileSync(".next/BUILD_ID", "utf8").trim();
  } catch {
    return String(Date.now());
  }
}

export default serwist({
  swSrc: "sw/index.ts",
  swDest: "public/sw.js",
  // Private pages are never precached; only the offline page below is.
  precachePrerendered: false,
  globPatterns: ["public/icons/*.png"],
  additionalPrecacheEntries: [{ url: "/offline", revision: buildId() }],
});
