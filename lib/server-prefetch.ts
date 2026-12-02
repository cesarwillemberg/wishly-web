import "server-only";

import { cookies, headers } from "next/headers";

import { API_TIMEOUT_MS, apiBaseUrl } from "@/lib/api/client";
import { SESSION_COOKIE } from "@/lib/auth/cookie";
import { allowedBackendPath } from "@/lib/bff-path";
import { clientIpHeaders } from "@/lib/client-ip";
import { parseListsPayload, parseSnapshot, type ListSnapshot, type WishList } from "@/lib/domain";

/**
 * Server-side reads for the first page load. They return the same parsed shapes as the browser
 * clients in `lib/client-api.ts`, so the React Query cache cannot tell them apart.
 *
 * The session token is read from the httpOnly cookie here and never leaves the server. Paths go
 * through the same allowlist as the BFF, so an id taken from the URL cannot reach another route.
 */
async function getJson(path: string): Promise<unknown> {
  const backendPath = allowedBackendPath(path.split("/"));
  if (!backendPath) throw new Error("path not allowed");
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) throw new Error("no session");
  const requestHeaders = await headers();

  const response = await fetch(`${apiBaseUrl()}/api/${backendPath}`, {
    headers: {
      accept: "application/json",
      authorization: `Bearer ${token}`,
      ...clientIpHeaders({ headers: requestHeaders }),
    },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`API answered ${response.status}`);
  return response.json();
}

// Both resolve to null instead of failing: the browser then asks by itself and handles the error
// (an expired session, a list that is not this account's) exactly as it did before.

export async function fetchListsOnServer(): Promise<WishList[] | null> {
  try {
    return parseListsPayload(await getJson("lists"));
  } catch {
    return null;
  }
}

export async function fetchSnapshotOnServer(listId: string): Promise<ListSnapshot | null> {
  try {
    return parseSnapshot(await getJson(`lists/${listId}/items`));
  } catch {
    return null;
  }
}

/**
 * True for the request that loads the page itself. Moving between pages inside the app (and
 * prefetching one) is a `fetch()` from the browser, which marks it `Sec-Fetch-Dest: empty`; those
 * visits already have a warm client cache and ask for what they need on their own, so asking the
 * API from the server too would only add load. Browsers that do not send the header get the
 * prefetch, which is harmless. (Next hides its own `rsc` header from `headers()`.)
 */
export async function isDocumentRequest(): Promise<boolean> {
  const destination = (await headers()).get("sec-fetch-dest");
  return destination == null || destination === "document";
}
