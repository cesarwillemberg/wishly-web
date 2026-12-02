import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { API_TIMEOUT_MS, apiBaseUrl } from "@/lib/api/client";
import { SESSION_COOKIE } from "@/lib/auth/cookie";
import { allowedBackendPath } from "@/lib/bff-path";
import { clientIpHeaders } from "@/lib/client-ip";
import { itemImageCacheControl } from "@/lib/image-cache";
import { compressImage } from "@/lib/image-compress";

type RouteContext = { params: Promise<{ path: string[] }> };

async function proxy(request: Request, context: RouteContext, method: string) {
  const backendPath = allowedBackendPath((await context.params).path);
  if (!backendPath) {
    return NextResponse.json({ message: "Não encontramos esse caminho." }, { status: 404 });
  }
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ message: "Faça login para continuar." }, { status: 401 });
  }

  const incoming = new URL(request.url);
  const headers = new Headers();
  headers.set("accept", request.headers.get("accept") || "*/*");
  headers.set("authorization", `Bearer ${token}`);
  for (const [name, value] of Object.entries(clientIpHeaders(request))) headers.set(name, value);
  const contentType = request.headers.get("content-type");
  if (contentType && method !== "GET" && method !== "HEAD")
    headers.set("content-type", contentType);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const body = method === "GET" || method === "HEAD" ? undefined : await request.arrayBuffer();
    const response = await fetch(`${apiBaseUrl()}/api/${backendPath}${incoming.search}`, {
      method,
      headers,
      body: body && body.byteLength > 0 ? body : undefined,
      signal: controller.signal,
      cache: "no-store",
    });
    const payload = await response.arrayBuffer();
    const outgoing = new Headers();
    const type = response.headers.get("content-type") ?? "";
    // Profile photos are addressed by ?v=<avatar_at>, so the browser may keep them for a day.
    const cacheablePhoto = response.ok && /^users\/[^/]+\/avatar$/.test(backendPath);
    outgoing.set("cache-control", cacheablePhoto ? "private, max-age=86400" : "private, no-store");
    if (response.status === 204) return new NextResponse(null, { status: 204, headers: outgoing });
    if (response.ok && backendPath.endsWith("/image") && type.startsWith("image/")) {
      // The format depends on Accept, so every answer for an image must say so.
      outgoing.set("vary", "accept");
      outgoing.set(
        "cache-control",
        itemImageCacheControl(backendPath, incoming.search, response.ok),
      );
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
        console.error("image compression failed");
      }
    }
    if (type) outgoing.set("content-type", type);
    return new NextResponse(payload.byteLength > 0 ? payload : null, {
      status: response.status,
      headers: outgoing,
    });
  } catch (error) {
    console.error("BFF request failed");
    const timedOut =
      error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError");
    return NextResponse.json(
      {
        message: timedOut
          ? "O servidor demorou demais para responder. Tente de novo."
          : "Não foi possível falar com o servidor.",
      },
      { status: timedOut ? 504 : 503 },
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

export function PATCH(request: Request, context: RouteContext) {
  return proxy(request, context, "PATCH");
}

export function PUT(request: Request, context: RouteContext) {
  return proxy(request, context, "PUT");
}

export function DELETE(request: Request, context: RouteContext) {
  return proxy(request, context, "DELETE");
}
