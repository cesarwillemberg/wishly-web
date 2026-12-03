import "server-only";

import { callApi } from "./call";
import { createWishlyClient } from "./client";
import {
  messageFromApi,
  networkMessage,
  parseAuthPayload,
  parsePending,
  parseUser,
  toSessionUser,
  type PendingConfirmation,
  type SessionUser,
} from "./parse";

export type LoginResult =
  | { kind: "ok"; token: string; user: SessionUser }
  /** The password was right but the e-mail was never confirmed. */
  | { kind: "unverified"; pending: PendingConfirmation; message: string }
  | { kind: "error"; status: number; message: string };

export async function loginAccount(
  email: string,
  password: string,
  remember: boolean,
  extra: Record<string, string> = {},
): Promise<LoginResult> {
  const answer = await callApi("/api/auth/login", {
    body: { email, password, remember },
    extra,
  });
  if (answer.status === 403) {
    const pending = parsePending(answer.data);
    const code =
      answer.data && typeof answer.data === "object"
        ? (answer.data as Record<string, unknown>).code
        : null;
    if (pending && code === "email_not_verified") {
      return { kind: "unverified", pending, message: answer.message };
    }
  }
  if (!answer.ok) return { kind: "error", status: answer.status, message: answer.message };
  const parsed = parseAuthPayload(answer.data);
  if (!parsed) return { kind: "error", status: 502, message: "Resposta inesperada do servidor." };
  return { kind: "ok", token: parsed.token, user: toSessionUser(parsed.user) };
}

export type RegisterResult =
  | { kind: "pending"; pending: PendingConfirmation }
  | { kind: "error"; status: number; message: string };

export async function registerAccount(
  body: Record<string, unknown>,
  extra: Record<string, string> = {},
): Promise<RegisterResult> {
  const answer = await callApi("/api/auth/register", { body, extra });
  if (!answer.ok) return { kind: "error", status: answer.status, message: answer.message };
  const pending = parsePending(answer.data);
  if (!pending) return { kind: "error", status: 502, message: "Resposta inesperada do servidor." };
  return { kind: "pending", pending };
}

export type CurrentUserResult =
  | { status: "ok"; user: SessionUser }
  | { status: "invalid" }
  | { status: "unreachable"; message: string };

export async function fetchCurrentUser(token: string): Promise<CurrentUserResult> {
  try {
    const client = createWishlyClient(token);
    const result = await client.GET("/api/me", {
      params: { header: { authorization: `Bearer ${token}` } },
    });
    // 403 is an account whose e-mail is not confirmed (an old session of a pending sign-up).
    if (result.response.status === 401 || result.response.status === 403) {
      return { status: "invalid" };
    }
    if (!result.response.ok) {
      return {
        status: "unreachable",
        message: messageFromApi(result.error, result.response.status),
      };
    }
    const user = parseUser(result.data);
    if (!user) return { status: "unreachable", message: "Resposta inesperada do servidor." };
    return { status: "ok", user: toSessionUser(user) };
  } catch (error) {
    return { status: "unreachable", message: networkMessage(error) };
  }
}

export type PendingStatus =
  | { status: "ok"; maskedEmail: string; email: string; resendAfter: number; hasCode: boolean }
  | { status: "invalid" }
  | { status: "unreachable"; message: string };

/** What the confirmation page shows: the masked address and how long until a new code may be asked. */
export async function fetchPendingStatus(token: string): Promise<PendingStatus> {
  const answer = await callApi("/api/auth/verify", { method: "GET", token });
  if (answer.status === 401) return { status: "invalid" };
  const data =
    answer.data && typeof answer.data === "object"
      ? (answer.data as Record<string, unknown>)
      : null;
  if (!answer.ok || !data || typeof data.email !== "string") {
    return { status: "unreachable", message: answer.message || networkMessage(null) };
  }
  return {
    status: "ok",
    email: data.email,
    maskedEmail: typeof data.masked_email === "string" ? data.masked_email : data.email,
    resendAfter: typeof data.resend_after === "number" ? data.resend_after : 0,
    hasCode: data.has_code !== false,
  };
}
