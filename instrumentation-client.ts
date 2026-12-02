import { initBotId } from "botid/client/core";

import { BOT_PROTECTED_ROUTES } from "./lib/bot-id";

// Vercel BotID adds its challenge headers to the requests in BOT_PROTECTED_ROUTES. Its scripts
// are served by Vercel, so outside Vercel (local `next start`, the end-to-end suite) it stays off:
// there the script would not load and every protected request would fail.
if (process.env.NEXT_PUBLIC_BOTID_ENABLED === "1") {
  initBotId({ protect: BOT_PROTECTED_ROUTES });
}
