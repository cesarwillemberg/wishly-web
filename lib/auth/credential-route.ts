import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { passwordChangeError } from "@/lib/account";
import { changeCredential } from "@/lib/api/account";
import { cleanEmail } from "@/lib/api/parse";
import { clientIpHeaders } from "@/lib/client-ip";
import { SESSION_COOKIE, sessionCookieOptions } from "./cookie";
import { rejectsCrossSiteJson } from "./cross-site";

const WRONG_PASSWORD = "Senha atual incorreta.";

function message(text: string, status: number) {
  return NextResponse.json({ message: text }, { status, headers: { "cache-control": "no-store" } });
}

export async function handleCredentialChange(request: Request, kind: "email" | "password") {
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

  let result;
  if (kind === "email") {
    const email = cleanEmail(text("email"));
    if (!email) return message("Informe um e-mail válido.", 400);
    const password = text("password");
    if (!password) return message("Informe a senha atual.", 400);
    result = await changeCredential(
      token,
      "/api/me/email",
      { email, password },
      clientIpHeaders(request),
    );
  } else {
    const current = text("currentPassword");
    const next = text("newPassword");
    const invalid = passwordChangeError(current, next);
    if (invalid) return message(invalid, 400);
    result = await changeCredential(
      token,
      "/api/me/password",
      {
        current_password: current,
        new_password: next,
      },
      clientIpHeaders(request),
    );
  }

  if (!result.ok) {
    // A wrong current password is a form error, not an expired session, so it must not be a 401.
    const status = result.status === 401 && result.message === WRONG_PASSWORD ? 400 : result.status;
    return message(result.message, status);
  }
  const response = NextResponse.json(
    { user: result.user },
    { headers: { "cache-control": "no-store" } },
  );
  response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(request));
  return response;
}
