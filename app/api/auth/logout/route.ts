import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/cookie";
import { relativeRedirect } from "@/lib/auth/redirect";

export async function POST(request: Request) {
  const response = relativeRedirect("/entrar", 303);
  response.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(request, 0));
  return response;
}
