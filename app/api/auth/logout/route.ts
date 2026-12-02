import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/cookie";
import { isCrossSite } from "@/lib/auth/cross-site";
import { relativeRedirect } from "@/lib/auth/redirect";

export async function POST(request: Request) {
  // Another site must not be able to sign people out with a hidden form.
  if (isCrossSite(request)) return relativeRedirect("/", 303);
  const response = relativeRedirect("/entrar", 303);
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(request, 0));
  return response;
}
