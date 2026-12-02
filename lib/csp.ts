/**
 * Content-Security-Policy for every page.
 *
 * Scripts keep 'unsafe-inline': nonces need every page rendered per request, which the Next.js
 * CSP guide says is incompatible with `cacheComponents` / partial prerendering, and Next's own
 * inline RSC payload scripts change on every render, so they cannot be hashed either. What the
 * policy still enforces: scripts, connections, images and frames only from this site plus the
 * analytics vendors that `lib/analytics.ts` may load, no plugins, no `<base>` hijack, forms only to
 * this site, and no framing by other sites.
 */
const ANALYTICS_SCRIPTS = [
  "https://www.googletagmanager.com",
  "https://*.google-analytics.com",
  "https://connect.facebook.net",
  "https://*.clarity.ms",
];

const ANALYTICS_CONNECT = [
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
  "https://*.g.doubleclick.net",
  "https://www.google.com",
  "https://www.facebook.com",
  "https://connect.facebook.net",
  "https://*.clarity.ms",
  "https://c.bing.com",
];

const ANALYTICS_IMAGES = [
  "https://*.google-analytics.com",
  "https://*.googletagmanager.com",
  "https://*.g.doubleclick.net",
  "https://www.google.com",
  "https://www.facebook.com",
  "https://*.clarity.ms",
  "https://c.bing.com",
];

const VERCEL_DEV_SCRIPTS = "https://va.vercel-scripts.com";
const ANALYTICS_FRAMES = ["https://*.googletagmanager.com", "https://*.doubleclick.net"];

export function contentSecurityPolicy(dev = false): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      // In production Vercel Analytics and Speed Insights load from this origin (/_vercel/...);
      // in development their debug scripts come from Vercel's CDN.
      ...(dev ? ["'unsafe-eval'", VERCEL_DEV_SCRIPTS] : []),
      ...ANALYTICS_SCRIPTS,
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...ANALYTICS_IMAGES],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(dev ? ["ws:"] : []), ...ANALYTICS_CONNECT],
    "frame-src": ANALYTICS_FRAMES,
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, values]) => `${name} ${values.join(" ")}`)
    .join("; ");
}
