/**
 * Requests protected by Vercel BotID.
 *
 * `instrumentation-client.ts` gives this list to BotID, which then attaches its headers to these
 * requests only, and the Route Handlers call `rejectBots()` (`lib/bot-check.ts`) for exactly the
 * requests `isBotProtected` accepts. A handler that checks a request missing from this list would
 * treat every visitor as a bot, so both sides read the same list.
 *
 * `*` matches any run of characters, including `/`, the same way BotID matches paths.
 */
export const BOT_PROTECTED_ROUTES: { path: string; method: string }[] = [
  { path: "/api/auth/login", method: "POST" },
  { path: "/api/auth/register", method: "POST" },
  // Each of these sends an e-mail or looks up a document, so a script could otherwise run up the bill.
  { path: "/api/auth/password/forgot", method: "POST" },
  { path: "/api/auth/verify/resend", method: "POST" },
  { path: "/api/cep/*", method: "GET" },
  // Anonymous reservations on a public list: a bot could otherwise reserve every gift.
  { path: "/api/public/share/*/items/*/reservation", method: "POST" },
  // Secret Santa: a bot could take every name, fill a group or send e-mails.
  { path: "/api/public/secret-santa/*/claim", method: "POST" },
  { path: "/api/public/secret-santa/*/join", method: "POST" },
  { path: "/api/public/secret-santa/*/me/email", method: "PUT" },
  // Custom events: a bot could fill the guest list or reserve every gift.
  { path: "/api/public/event-pages/*/guests", method: "POST" },
  { path: "/api/public/event-pages/*/items/*/reservation", method: "POST" },
];

function pattern(path: string): RegExp {
  const escaped = path
    .replace(/[.?+^$[\]\\(){}|-]/g, "\\$&")
    .split("*")
    .join(".*");
  return new RegExp(`^${escaped}$`);
}

export function isBotProtected(method: string, pathname: string): boolean {
  return BOT_PROTECTED_ROUTES.some(
    (route) =>
      route.method.toUpperCase() === method.toUpperCase() && pattern(route.path).test(pathname),
  );
}
