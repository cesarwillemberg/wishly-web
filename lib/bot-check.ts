import "server-only";

import { checkBotId } from "botid/server";
import { NextResponse } from "next/server";

/**
 * Returns a 403 response when Vercel BotID says the request comes from a bot, otherwise null.
 * Call it only for requests listed in `lib/bot-id.ts`.
 *
 * BotID works only on Vercel (it needs Vercel's OIDC token), so elsewhere, such as a local
 * `next start` or the end-to-end suite, every request passes. If the check itself fails, the
 * request also passes: a BotID outage must not lock people out of their accounts, and the API
 * still applies its own rate limits.
 */
export async function rejectBots(): Promise<NextResponse | null> {
  if (process.env.VERCEL !== "1") return null;
  try {
    const verification = await checkBotId();
    if (!verification.isBot) return null;
  } catch {
    console.error("BotID check failed");
    return null;
  }
  return NextResponse.json({ message: "Pedido recusado." }, { status: 403 });
}
