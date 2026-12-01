/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, NetworkOnly, Serwist } from "serwist";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";

// Built by `serwist build` after `next build` (see serwist.config.mjs) into public/sw.js.
//
// What this worker does, on purpose:
// - Precaches only the offline page.
// - Keeps the hashed files under /_next/static in a cache (they never change for a given URL).
// - Sends every page, API call, and server component request straight to the network. Wishly
//   shows private data behind a cookie session, so nothing but the offline page is ever stored
//   as HTML, and an old build cannot be served from a cache.
// - Does not take over on its own: a new worker waits until the page asks it to (SKIP_WAITING,
//   handled by Serwist), so the update notice controls when the page reloads.

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  runtimeCaching: [
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "wishly-static",
        plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
    },
    {
      matcher: ({ request }) => request.mode === "navigate",
      handler: new NetworkOnly(),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
