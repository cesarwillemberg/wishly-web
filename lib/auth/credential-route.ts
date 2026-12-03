import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { passwordChangeError } from "@/lib/account";
import { changeCredential, type CredentialResult } from "@/lib/api/account";
import { callApi } from "@/lib/api/call";
import { cleanEmail } from "@/lib/api/parse";
import { clientIpHeaders } from "@/lib/client-ip";
import { SESSION_COOKIE, loginCookieOptions } from "./cookie";
import { rejectsCrossSiteJson } from "./cross-site";
import { tokenRemembered } from "./token";

const WRONG_PASSWORD = "Senha atual incorreta.";

function message(text: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json(
    { message: text, ...extra },
    { status, headers: { "cache-control": "no-store" } },
  );
}

/** A wrong current password is a form error, not an expired session, so it must not be a 401. */
function formStatus(status: number, text: string): number {
  return status === 401 && text === WRONG_PASSWORD ? 400 : status;
}

/**
 * E-mail and password changes. A password change and an e-mail confirmation return a new JWT: it
 * goes into the httpOnly cookie, with the same kind of expiry as the session it replaces, and never
 * to the browser. Starting an e-mail change only sends a code and changes nothing yet.
 */
export async function handleCredentialChange(
  request: Request,
  kind: "email" | "email-confirm" | "password",
) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (rejectsCrossSiteJson(request)) return message("Pedido recusado.", 403);
  if (!token) return message("Faça login para continuar.", 401);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return message("Não entendemos esse pedido.", 400);
  }
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const text = (key: string) => (typeof record[key] === "string" ? (record[key] as string) : "");
  const extra = clientIpHeaders(request);

  if (kind === "email") {
    const email = cleanEmail(text("email"));
    if (!email) return message("Informe um e-mail válido.", 400);
    const password = text("password");
    if (!password) return message("Informe a senha atual.", 400);
    const answer = await callApi("/api/me/email", { token, body: { email, password }, extra });
    if (!answer.ok) return message(answer.message, formStatus(answer.status, answer.message));
    const data = (answer.data ?? {}) as Record<string, unknown>;
    return NextResponse.json(
      {
        pendingEmail: email,
        maskedEmail: typeof data.masked_email === "string" ? data.masked_email : email,
        resendAfter: typeof data.resend_after === "number" ? data.resend_after : 60,
        emailSent: data.email_sent !== false,
      },
      { status: 202, headers: { "cache-control": "no-store" } },
    );
  }

  let result: CredentialResult;
  if (kind === "email-confirm") {
    const code = text("code");
    if (!code) return message("Digite os 6 números do código.", 400);
    result = await changeCredential(token, "/api/me/email/confirm", { code }, extra);
  } else {
    const current = text("currentPassword");
    const next = text("newPassword");
    const invalid = passwordChangeError(current, next);
    if (invalid) return message(invalid, 400);
    result = await changeCredential(
      token,
      "/api/me/password",
      { current_password: current, new_password: next },
      extra,
    );
  }

  if (!result.ok) return message(result.message, formStatus(result.status, result.message));
  const response = NextResponse.json(
    { user: result.user },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.set(
    SESSION_COOKIE,
    result.token,
    loginCookieOptions(request, tokenRemembered(result.token)),
  );
  return response;
}
