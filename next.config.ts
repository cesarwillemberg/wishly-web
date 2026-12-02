import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./lib/csp";

const nextConfig: NextConfig = {
  cacheComponents: true,
  env: {
    // Vercel BotID only runs on Vercel builds (see instrumentation-client.ts).
    NEXT_PUBLIC_BOTID_ENABLED: process.env.VERCEL === "1" ? "1" : "",
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  partialPrefetching: true,
  async headers() {
    return [
      {
        // Script/connect origins, clickjacking, MIME sniffing and referrer leaks of share tokens.
        source: "/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(process.env.NODE_ENV === "development"),
          },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
      {
        // The browser must always ask for the worker file, or a bad one could stay for a day.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
