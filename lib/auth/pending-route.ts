import "server-only";

import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import type { ApiAnswer } from "@/lib/api/call";

import { PENDING_COOKIE, pendingCookieOptions } from "./cookie";
import { fail } from "./route-helpers";

export const PENDING_EXPIRED =
  "O tempo para confirmar acabou. Entre de novo para receber outro código.";

export async function pendingToken(): Promise<string | null> {
  return (await cookies()).get(PENDING_COOKIE)?.value ?? null;
}

/**
 * The answer for a call made with the pending token that the API refused. A 401 means the token is
 * gone (an hour passed, or the address was replaced by another sign-up), so the cookie is dropped
 * and the page sends the person back to sign in.
 */
export function pendingFailure(request: Request, answer: ApiAnswer): NextResponse {
  if (answer.status === 401) {
    const response = fail(PENDING_EXPIRED, 401, { code: "pending_expired" });
    response.cookies.set(PENDING_COOKIE, "", pendingCookieOptions(request, 0));
    return response;
  }
  return fail(answer.message, answer.status);
}
