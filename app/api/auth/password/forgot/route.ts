import { callApi } from "@/lib/api/call";
import { cleanEmail } from "@/lib/api/parse";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

/** Always the same answer for a valid address, so nobody can use this form to find out who has an account. */
export async function POST(request: Request) {
  const refused = await guardPost(request, { bots: true });
  if (refused) return refused;
  const record = await readRecord(request);
  if (!record) return fail("Informe um e-mail válido.", 400);
  const email = cleanEmail(text(record, "email"));
  if (!email) return fail("Informe um e-mail válido.", 400);

  const answer = await callApi("/api/auth/password/forgot", {
    body: { email },
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return fail(answer.message, answer.status);
  return reply({ ok: true }, 202);
}
