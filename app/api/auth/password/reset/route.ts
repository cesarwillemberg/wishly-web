import { callApi } from "@/lib/api/call";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";
import { newPasswordError } from "@/lib/password-policy";

export async function POST(request: Request) {
  const refused = await guardPost(request);
  if (refused) return refused;
  const record = await readRecord(request);
  if (!record) return fail("Não entendemos esse pedido.", 400);
  const password = text(record, "password");
  const invalid = newPasswordError(password);
  if (invalid) return fail(invalid, 400);

  const answer = await callApi("/api/auth/password/reset", {
    body: { token: text(record, "token"), password },
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return fail(answer.message, answer.status);
  // No session is opened here: the person signs in with the new password.
  return reply({ ok: true });
}
