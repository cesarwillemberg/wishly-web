import { callApi } from "@/lib/api/call";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

/** Tells the reset page whether its link still works, before the person types a new password. */
export async function POST(request: Request) {
  const refused = await guardPost(request);
  if (refused) return refused;
  const record = await readRecord(request);
  if (!record) return fail("Não entendemos esse pedido.", 400);

  const answer = await callApi("/api/auth/password/reset/check", {
    body: { token: text(record, "token") },
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return fail(answer.message, answer.status);
  return reply({ ok: true });
}
