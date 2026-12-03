import "server-only";

import { NextResponse } from "next/server";

import { rejectBots } from "@/lib/bot-check";

import { rejectsCrossSiteJson } from "./cross-site";

/** A JSON answer that browsers and proxies never keep: these carry codes, tokens and personal data. */
export function reply(body: Record<string, unknown>, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

export function fail(message: string, status: number, extra: Record<string, unknown> = {}) {
  return reply({ message, ...extra }, status);
}

/**
 * The checks every auth POST starts with: no cross-site or non-JSON posts, and, where the route is
 * listed in `lib/bot-id.ts`, no bots. Returns the refusal to send, or null to go on.
 */
export async function guardPost(
  request: Request,
  options: { bots?: boolean } = {},
): Promise<NextResponse | null> {
  if (rejectsCrossSiteJson(request)) return fail("Pedido recusado.", 403);
  if (options.bots) {
    const refusal = await rejectBots();
    if (refusal) return refusal;
  }
  return null;
}

export async function readRecord(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const payload: unknown = await request.json();
    return payload && typeof payload === "object" && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function text(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === "string" ? value : "";
}
