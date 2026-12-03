import "server-only";

import { API_TIMEOUT_MS, apiBaseUrl } from "./client";
import {
  messageFromApi,
  networkMessage,
  parseAuthPayload,
  toSessionUser,
  type SessionUser,
} from "./parse";

export type CredentialResult =
  { ok: true; token: string; user: SessionUser } | { ok: false; status: number; message: string };

/**
 * E-mail and password changes return a fresh JWT (the old one stops working), so they run only here,
 * on the server. The route handler stores the new token in the httpOnly cookie and never sends it
 * to the browser.
 */
export async function changeCredential(
  token: string,
  path: "/api/me/email/confirm" | "/api/me/password",
  body: Record<string, string>,
  extra: Record<string, string> = {},
): Promise<CredentialResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBaseUrl()}${path}`, {
      method: "POST",
      headers: {
        accept: "application/json",
        ...extra,
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    const text = await response.text();
    let data: unknown = null;
    try {
      data = text ? (JSON.parse(text) as unknown) : null;
    } catch {
      data = null;
    }
    if (!response.ok) {
      return { ok: false, status: response.status, message: messageFromApi(data, response.status) };
    }
    const parsed = parseAuthPayload(data);
    if (!parsed) return { ok: false, status: 502, message: "Resposta inesperada do servidor." };
    return { ok: true, token: parsed.token, user: toSessionUser(parsed.user) };
  } catch (error) {
    const timedOut =
      error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    return { ok: false, status: timedOut ? 504 : 503, message: networkMessage(error) };
  } finally {
    clearTimeout(timer);
  }
}
