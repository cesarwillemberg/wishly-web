import { cookies } from "next/headers";
import { fetchCurrentUser } from "@/lib/api/auth";
import { safeNextPath } from "@/lib/navigation";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/cookie";
import { relativeRedirect } from "@/lib/auth/redirect";

/**
 * Clears a session the API no longer accepts. It is a GET because the app reaches it by
 * navigation, so a third-party link could trigger it: the cookie is only removed after the API
 * confirms the token is invalid. A valid session is left alone (use POST /api/auth/logout).
 */
export async function GET(request: Request) {
  const next = safeNextPath(new URL(request.url).searchParams.get("next"));
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const invalid = token ? (await fetchCurrentUser(token)).status === "invalid" : false;
  if (token && !invalid) return relativeRedirect(next);
  const response = relativeRedirect(
    next === "/" ? "/entrar" : `/entrar?${new URLSearchParams({ next })}`,
  );
  if (token) response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(request, 0));
  return response;
}
