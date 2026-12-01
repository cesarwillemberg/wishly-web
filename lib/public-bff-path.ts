const SEGMENT = /^[A-Za-z0-9_-]+$/;
const TOKEN = /^[A-Za-z0-9_-]{1,200}$/;

/** Public paths under FastAPI's `/api` prefix that may be proxied without a session. */
export function allowedPublicBackendPath(segments: string[]): string | null {
  if (segments.some((segment) => !SEGMENT.test(segment))) return null;

  if (segments.length === 2 && segments[0] === "share" && TOKEN.test(segments[1] ?? "")) {
    return segments.join("/");
  }
  if (
    segments.length === 3 &&
    segments[0] === "invites" &&
    TOKEN.test(segments[1] ?? "") &&
    segments[2] === "preview"
  ) {
    return segments.join("/");
  }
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
