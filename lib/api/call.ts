import "server-only";

import { API_TIMEOUT_MS, apiBaseUrl } from "./client";
import { messageFromApi, networkMessage } from "./parse";

export type ApiAnswer = {
  ok: boolean;
  status: number;
  /** The parsed JSON body, or null when there is none or it is not JSON. */
  data: unknown;
  /** The pt-BR text to show: the API's `detail` when it sent one. */
  message: string;
};

type CallOptions = {
  method?: "GET" | "POST" | "PATCH" | "PUT";
  body?: unknown;
  token?: string;
  /** `clientIpHeaders(request)`, so the API rate-limits the visitor and not this server. */
  extra?: Record<string, string>;
};

/** One server-side call to the API with a timeout, for the auth routes whose answers carry more than a user. */
export async function callApi(path: string, options: CallOptions = {}): Promise<ApiAnswer> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBaseUrl()}${path}`, {
      method: options.method ?? "POST",
      headers: {
        accept: "application/json",
        ...options.extra,
        ...(options.body === undefined ? {} : { "content-type": "application/json" }),
        ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
    return {
      ok: response.ok,
      status: response.status,
      data,
      message: response.ok ? "" : messageFromApi(data, response.status),
    };
  } catch (error) {
    const timedOut =
      error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    return { ok: false, status: timedOut ? 504 : 503, data: null, message: networkMessage(error) };
  } finally {
    clearTimeout(timer);
  }
}
