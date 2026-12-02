import { NextResponse } from "next/server";

import { registerAccount } from "@/lib/api/auth";
import { cleanEmail, passwordError } from "@/lib/api/parse";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/cookie";
import { rejectsCrossSiteJson } from "@/lib/auth/cross-site";
import { rejectBots } from "@/lib/bot-check";
import { clientIpHeaders } from "@/lib/client-ip";

export async function POST(request: Request) {
  if (rejectsCrossSiteJson(request)) {
    return NextResponse.json({ message: "Pedido recusado." }, { status: 403 });
  }
  const botRejection = await rejectBots();
  if (botRejection) return botRejection;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Informe um e-mail válido." }, { status: 400 });
  }
  const record = payload && typeof payload === "object" ? (payload as Record<string, unknown>) : {};
  const email = typeof record.email === "string" ? cleanEmail(record.email) : null;
  const password = typeof record.password === "string" ? record.password : "";
  if (!email) return NextResponse.json({ message: "Informe um e-mail válido." }, { status: 400 });
  const invalidPassword = passwordError(password);
  if (invalidPassword) return NextResponse.json({ message: invalidPassword }, { status: 400 });

  const result = await registerAccount(email, password, clientIpHeaders(request));
  if (!result.ok) return NextResponse.json({ message: result.message }, { status: result.status });

  const response = NextResponse.json({ user: result.user }, { status: 201 });
  response.cookies.set(SESSION_COOKIE, result.token, sessionCookieOptions(request));
  return response;
}
