export const SESSION_COOKIE = "wishly_session";

/** The API issues JWTs for 30 days (`token_version` still revokes them). */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

function isHttps(request: Request) {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

export function sessionCookieOptions(request: Request, maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps(request),
    path: "/",
    maxAge,
  };
}

/**
 * The session cookie for a sign-in. "Manter conectado" keeps it for 30 days; without it the cookie
 * has no expiry, so the browser drops it when it closes (the API also limits that token to 12 hours).
 */
export function loginCookieOptions(request: Request, remember: boolean) {
  const session = {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps(request),
    path: "/",
  };
  return remember ? { ...session, maxAge: SESSION_MAX_AGE } : session;
}

/** A person who signed up but has not typed the e-mail code yet. It opens only the confirmation page. */
export const PENDING_COOKIE = "wishly_pending";
export const PENDING_MAX_AGE = 60 * 60;

export function pendingCookieOptions(request: Request, maxAge = PENDING_MAX_AGE) {
  return sessionCookieOptions(request, maxAge);
}
