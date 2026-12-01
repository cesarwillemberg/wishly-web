import {
  parseInvitePreview,
  parsePublicShareSnapshot,
  type InvitePreview,
  type PublicShareSnapshot,
} from "./domain";

export class PublicApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PublicApiError";
    this.status = status;
  }
}

async function publicBff(path: string, init?: RequestInit): Promise<unknown> {
  const headers = new Headers(init?.headers);
  headers.set("accept", "application/json");
  if (init?.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`/api/public/${path}`, { ...init, credentials: "omit", headers });
  if (response.status === 204) return null;
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const record = data && typeof data === "object" ? (data as Record<string, unknown>) : {};
    const message =
      typeof record.message === "string"
        ? record.message
        : typeof record.detail === "string"
          ? record.detail
          : "Não foi possível concluir agora.";
    throw new PublicApiError(message, response.status);
  }
  return data;
}

function encodePath(...segments: string[]): string {
  return segments.map(encodeURIComponent).join("/");
}

export async function fetchPublicList(
  shareToken: string,
  claims?: Record<string, string>,
): Promise<PublicShareSnapshot> {
  const headers = new Headers();
  if (claims && Object.keys(claims).length > 0) {
    headers.set(
      "x-claims",
      Object.entries(claims)
        .map(([itemId, claimToken]) => `${itemId}:${claimToken}`)
        .join(","),
    );
  }
  const data = await publicBff(encodePath("share", shareToken), { headers });
  const snapshot = parsePublicShareSnapshot(data);
  if (!snapshot) throw new PublicApiError("Resposta inesperada do servidor.", 502);
  return snapshot;
}

export async function fetchPublicInvitePreview(token: string): Promise<InvitePreview> {
  const data = await publicBff(encodePath("invites", token, "preview"));
  const preview = parseInvitePreview(data);
  if (!preview) throw new PublicApiError("Resposta inesperada do servidor.", 502);
  return preview;
}

export async function reservePublicItem(shareToken: string, itemId: string): Promise<string> {
  const data = await publicBff(encodePath("share", shareToken, "items", itemId, "reservation"), {
    method: "POST",
    body: JSON.stringify({}),
  });
  const token =
    data && typeof data === "object" ? (data as { claim_token?: unknown }).claim_token : null;
  if (typeof token !== "string" || !token) {
    throw new PublicApiError("Resposta inesperada do servidor.", 502);
  }
  return token;
}

export async function clearPublicReservation(
  shareToken: string,
  itemId: string,
  claimToken: string,
): Promise<void> {
  await publicBff(encodePath("share", shareToken, "items", itemId, "reservation"), {
    method: "DELETE",
    headers: { "x-claim-token": claimToken },
  });
}

export function publicItemImageSrc(shareToken: string, itemId: string): string {
  return `/api/public/${encodePath("share", shareToken, "items", itemId, "image")}`;
}
