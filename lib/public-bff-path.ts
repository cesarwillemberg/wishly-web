const SEGMENT = /^[A-Za-z0-9_-]+$/;
const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;

/** Public paths under FastAPI's `/api` prefix that may be proxied without a session. */
export function allowedPublicBackendPath(segments: string[]): string | null {
  if (segments.some((segment) => !SEGMENT.test(segment))) return null;

  if (segments.length === 2 && segments[0] === "share" && TOKEN.test(segments[1] ?? "")) {
    return segments.join("/");
  }
  // Counting a click on a product link (POST only, see the route's method rules).
  if (segments.length === 1 && segments[0] === "clicks") return "clicks";
  if (
    segments.length === 3 &&
    segments[0] === "invites" &&
    TOKEN.test(segments[1] ?? "") &&
    segments[2] === "preview"
  ) {
    return segments.join("/");
  }
  if (segments[0] === "secret-santa") return secretSantaPath(segments);
  if (segments[0] === "event-pages") return eventPagePath(segments);
  if (
    segments.length === 5 &&
    segments[0] === "share" &&
    TOKEN.test(segments[1] ?? "") &&
    segments[2] === "items" &&
    TOKEN.test(segments[3] ?? "") &&
    (segments[4] === "reservation" || segments[4] === "image")
  ) {
    return segments.join("/");
  }
  return null;
}

// Group slugs are 12 base58 characters (`santa_rules.SLUG_ALPHABET` in the API).
const SLUG = /^[1-9A-HJ-NP-Za-km-z]{12}$/;

const SANTA_PATHS = [
  /^secret-santa\/[^/]+$/,
  /^secret-santa\/[^/]+\/(?:claim|join)$/,
  /^secret-santa\/[^/]+\/me(?:\/(?:viewed|wishes|email|list))?$/,
  /^secret-santa\/[^/]+\/me\/wishes\/[^/]+$/,
  /^secret-santa\/[^/]+\/items\/[^/]+\/image$/,
];

function secretSantaPath(segments: string[]): string | null {
  if (!SLUG.test(segments[1] ?? "")) return null;
  if (segments.slice(2).some((segment) => !TOKEN.test(segment))) return null;
  const path = segments.join("/");
  return SANTA_PATHS.some((pattern) => pattern.test(path)) ? path : null;
}

/** Methods each public secret Santa path accepts. */
export function santaMethodAllowed(path: string, method: string): boolean {
  const rest = path.replace(/^secret-santa\/[^/]+/, "");
  const rules: Record<string, string[]> = {
    "": ["GET"],
    "/claim": ["POST"],
    "/join": ["POST"],
    "/me": ["GET"],
    "/me/viewed": ["POST"],
    "/me/wishes": ["GET", "POST"],
    "/me/email": ["PUT", "DELETE"],
    "/me/list": ["DELETE"],
  };
  if (/^\/me\/wishes\/[^/]+$/.test(rest)) return method === "PATCH" || method === "DELETE";
  if (/^\/items\/[^/]+\/image$/.test(rest)) return method === "GET";
  return (rules[rest] ?? []).includes(method);
}

/** Paths that act as a participant and so carry `x-participant-token`. */
export function santaParticipantPath(path: string): boolean {
  return /^secret-santa\/[^/]+\/me(?:\/|$)/.test(path);
}

export function santaImagePath(path: string): boolean {
  return /^secret-santa\/[^/]+\/items\/[^/]+\/image$/.test(path);
}

// --- Custom events (`/e/{slug}`): same 12-character slugs as secret Santa groups. ---

const EVENT_RULES: { pattern: RegExp; methods: string[] }[] = [
  { pattern: /^event-pages\/[^/]+$/, methods: ["GET"] },
  { pattern: /^event-pages\/[^/]+\/guests$/, methods: ["POST"] },
  { pattern: /^event-pages\/[^/]+\/me$/, methods: ["GET", "PATCH", "DELETE"] },
  { pattern: /^event-pages\/[^/]+\/items\/[^/]+\/reservation$/, methods: ["POST", "DELETE"] },
  { pattern: /^event-pages\/[^/]+\/items\/[^/]+\/image$/, methods: ["GET"] },
];

function eventPagePath(segments: string[]): string | null {
  if (!SLUG.test(segments[1] ?? "")) return null;
  if (segments.slice(2).some((segment) => !TOKEN.test(segment))) return null;
  const path = segments.join("/");
  return EVENT_RULES.some((rule) => rule.pattern.test(path)) ? path : null;
}

/** Methods each public event page path accepts. */
export function eventMethodAllowed(path: string, method: string): boolean {
  return EVENT_RULES.some((rule) => rule.pattern.test(path) && rule.methods.includes(method));
}

/** Paths that act as the guest and so carry `x-guest-token`. */
export function eventGuestPath(path: string): boolean {
  return /^event-pages\/[^/]+\/me$/.test(path);
}

/** The event page itself, which reads this browser's reservation claims from `x-claims`. */
export function eventViewPath(path: string): boolean {
  return /^event-pages\/[^/]+$/.test(path);
}

export function eventImagePath(path: string): boolean {
  return /^event-pages\/[^/]+\/items\/[^/]+\/image$/.test(path);
}
