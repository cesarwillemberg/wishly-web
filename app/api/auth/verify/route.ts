import { callApi } from "@/lib/api/call";
import { parseAuthPayload, toSessionUser } from "@/lib/api/parse";
import {
  PENDING_COOKIE,
  SESSION_COOKIE,
  loginCookieOptions,
  pendingCookieOptions,
} from "@/lib/auth/cookie";
import { pendingFailure, pendingToken } from "@/lib/auth/pending-route";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

export async function POST(request: Request) {
  const refused = await guardPost(request);
  if (refused) return refused;
  const token = await pendingToken();
  if (!token)
    return fail("Entre de novo para receber outro código.", 401, { code: "pending_expired" });
  const record = await readRecord(request);
  if (!record) return fail("Não entendemos esse pedido.", 400);
  const remember = record.remember === true;

  const answer = await callApi("/api/auth/verify", {
    token,
    body: { code: text(record, "code"), remember },
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return pendingFailure(request, answer);
  const parsed = parseAuthPayload(answer.data);
  if (!parsed) return fail("Resposta inesperada do servidor.", 502);

  const response = reply({ user: toSessionUser(parsed.user) });
  response.cookies.set(SESSION_COOKIE, parsed.token, loginCookieOptions(request, remember));
  response.cookies.set(PENDING_COOKIE, "", pendingCookieOptions(request, 0));
  return response;
}
