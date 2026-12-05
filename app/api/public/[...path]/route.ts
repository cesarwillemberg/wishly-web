import { NextResponse } from "next/server";

import { API_TIMEOUT_MS, apiBaseUrl } from "@/lib/api/client";
import {
  allowedPublicBackendPath,
  eventGuestPath,
  eventImagePath,
  eventMethodAllowed,
  eventViewPath,
  santaImagePath,
  santaMethodAllowed,
  santaParticipantPath,
} from "@/lib/public-bff-path";
import { rejectBots } from "@/lib/bot-check";
import { isBotProtected } from "@/lib/bot-id";
import { clientIpHeaders } from "@/lib/client-ip";
import { publicImageCacheControl } from "@/lib/image-cache";
import { compressImage } from "@/lib/image-compress";

type RouteContext = { params: Promise<{ path: string[] }> };

function notFound() {
  return NextResponse.json(
    { message: "Não encontramos esse caminho." },
    { status: 404, headers: { "cache-control": "private, no-store" } },
  );
}

function methodAllowed(path: string, method: string): boolean {
  if (path.startsWith("secret-santa/")) return santaMethodAllowed(path, method);
  if (path.startsWith("event-pages/")) return eventMethodAllowed(path, method);
  if (method !== "GET" && method !== "POST" && method !== "DELETE") return false;
  if (method === "GET") {
    return (
      /^share\/[A-Za-z0-9_-]+$/.test(path) ||
      /^invites\/[A-Za-z0-9_-]+\/preview$/.test(path) ||
      /^share\/[A-Za-z0-9_-]+\/items\/[A-Za-z0-9_-]+\/image$/.test(path)
    );
  }
  if (method === "POST" && path === "clicks") return true;
  if (method === "POST" || method === "DELETE") {
    return /^share\/[A-Za-z0-9_-]+\/items\/[A-Za-z0-9_-]+\/reservation$/.test(path);
  }
  return false;
}

async function proxy(request: Request, context: RouteContext, method: string) {
  const backendPath = allowedPublicBackendPath((await context.params).path);
  if (!backendPath || !methodAllowed(backendPath, method)) return notFound();
  if (isBotProtected(method, `/api/public/${backendPath}`)) {
    const botRejection = await rejectBots();
    if (botRejection) {
      botRejection.headers.set("cache-control", "private, no-store");
      return botRejection;
    }
  }

  const headers = new Headers();
  headers.set(
    "accept",
    backendPath.endsWith("/image") ? request.headers.get("accept") || "*/*" : "application/json",
  );
  for (const [name, value] of Object.entries(clientIpHeaders(request))) headers.set(name, value);
  const claims = request.headers.get("x-claims");
  if (
    method === "GET" &&
    (/^share\/[A-Za-z0-9_-]+$/.test(backendPath) || eventViewPath(backendPath)) &&
    claims
  ) {
    headers.set("x-claims", claims);
  }
  const claimToken = request.headers.get("x-claim-token");
  if (method === "DELETE" && backendPath.endsWith("/reservation") && claimToken) {
    headers.set("x-claim-token", claimToken);
  }
  const participantToken = request.headers.get("x-participant-token");
  if (
    santaParticipantPath(backendPath) &&
    participantToken &&
    /^[A-Za-z0-9_-]{1,200}$/.test(participantToken)
  ) {
    headers.set("x-participant-token", participantToken);
  }
  const guestToken = request.headers.get("x-guest-token");
  if (eventGuestPath(backendPath) && guestToken && /^[A-Za-z0-9_-]{1,200}$/.test(guestToken)) {
    headers.set("x-guest-token", guestToken);
  }
  const hasBody = method === "POST" || method === "PUT" || method === "PATCH";
  const contentType = request.headers.get("content-type");
  if (hasBody && contentType) headers.set("content-type", contentType);
  // Only photos take a query string: the signed one of a secret Santa list (version and signature)
  // and the version of an event item's photo.
  let search = "";
  if (eventImagePath(backendPath)) {
    const v = new URL(request.url).searchParams.get("v") ?? "";
    if (/^[A-Za-z0-9]{1,64}$/.test(v)) search = `?${new URLSearchParams({ v }).toString()}`;
  } else if (santaImagePath(backendPath)) {
    const incoming = new URL(request.url).searchParams;
    const v = incoming.get("v") ?? "";
    const sig = incoming.get("sig") ?? "";
    if (/^[A-Za-z0-9]{1,64}$/.test(v) && /^[A-Za-z0-9]{1,64}$/.test(sig)) {
      search = `?${new URLSearchParams({ v, sig }).toString()}`;
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const body = hasBody ? await request.arrayBuffer() : undefined;
    const response = await fetch(`${apiBaseUrl()}/api/${backendPath}${search}`, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const payload = await response.arrayBuffer();
    const outgoing = new Headers({ "cache-control": "private, no-store" });
    const type = response.headers.get("content-type") ?? "";
    if (response.status === 204) return new NextResponse(null, { status: 204, headers: outgoing });
    if (response.ok && backendPath.endsWith("/image") && type.startsWith("image/")) {
      // The format depends on Accept, so every answer for an image must say so.
      outgoing.set("vary", "accept");
      outgoing.set("cache-control", publicImageCacheControl(backendPath, response.ok));
      try {
        const compressed = await compressImage(payload, type, request.headers.get("accept") ?? "");
        if (compressed) {
          outgoing.set("content-type", compressed.type);
          return new NextResponse(new Uint8Array(compressed.body), {
            status: response.status,
            headers: outgoing,
          });
        }
      } catch {
        console.error("public image compression failed");
      }
    }
    if (type) outgoing.set("content-type", type);
    return new NextResponse(payload.byteLength > 0 ? payload : null, {
      status: response.status,
      headers: outgoing,
    });
  } catch (error) {
    const timedOut =
      error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    console.error("public BFF request failed");
    return NextResponse.json(
      {
        message: timedOut
          ? "O servidor demorou demais para responder. Tente de novo."
          : "Não foi possível falar com o servidor.",
      },
      { status: timedOut ? 504 : 503, headers: { "cache-control": "private, no-store" } },
    );
  } finally {
    clearTimeout(timer);
  }
}

export function GET(request: Request, context: RouteContext) {
  return proxy(request, context, "GET");
}

export function POST(request: Request, context: RouteContext) {
  return proxy(request, context, "POST");
}

export function DELETE(request: Request, context: RouteContext) {
  return proxy(request, context, "DELETE");
}

export function HEAD() {
  return notFound();
}

export function PUT(request: Request, context: RouteContext) {
  return proxy(request, context, "PUT");
}

export function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context, "PATCH");
}

export function OPTIONS() {
  return notFound();
}
