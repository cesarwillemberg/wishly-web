import { loginAccount } from "@/lib/api/auth";
import { cleanEmail, passwordError } from "@/lib/api/parse";
import {
  PENDING_COOKIE,
  SESSION_COOKIE,
  loginCookieOptions,
  pendingCookieOptions,
} from "@/lib/auth/cookie";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

export async function POST(request: Request) {
  const refused = await guardPost(request, { bots: true });
  if (refused) return refused;
  const record = await readRecord(request);
  if (!record) return fail("Informe um e-mail válido.", 400);

  const email = cleanEmail(text(record, "email"));
  if (!email) return fail("Informe um e-mail válido.", 400);
  const password = text(record, "password");
  const invalidPassword = passwordError(password);
  if (invalidPassword) return fail(invalidPassword, 400);
  // A caller that does not say (the end-to-end helpers, older code) keeps the 30-day session.
  const remember = record.remember !== false;

  const result = await loginAccount(email, password, remember, clientIpHeaders(request));
  if (result.kind === "unverified") {
    const response = fail(result.message, 403, {
      code: "email_not_verified",
      next: "/confirmar-email",
      maskedEmail: result.pending.maskedEmail,
    });
    response.cookies.set(PENDING_COOKIE, result.pending.token, pendingCookieOptions(request));
    return response;
  }
  if (result.kind === "error") return fail(result.message, result.status);

  const response = reply({ user: result.user });
  response.cookies.set(SESSION_COOKIE, result.token, loginCookieOptions(request, remember));
  response.cookies.set(PENDING_COOKIE, "", pendingCookieOptions(request, 0));
  return response;
}
