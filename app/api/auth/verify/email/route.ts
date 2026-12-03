import { callApi } from "@/lib/api/call";
import { cleanEmail } from "@/lib/api/parse";
import { pendingFailure, pendingToken } from "@/lib/auth/pending-route";
import { fail, guardPost, readRecord, reply, text } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

/** Fixes a mistyped address before the first confirmation. */
export async function POST(request: Request) {
  const refused = await guardPost(request);
  if (refused) return refused;
  const token = await pendingToken();
  if (!token)
    return fail("Entre de novo para receber outro código.", 401, { code: "pending_expired" });
  const record = await readRecord(request);
  if (!record) return fail("Não entendemos esse pedido.", 400);
  const email = cleanEmail(text(record, "email"));
  if (!email) return fail("Informe um e-mail válido.", 400);

  const answer = await callApi("/api/auth/verify/email", {
    token,
    body: { email },
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return pendingFailure(request, answer);
  const data = (answer.data ?? {}) as Record<string, unknown>;
  return reply({
    email,
    maskedEmail: typeof data.masked_email === "string" ? data.masked_email : email,
    resendAfter: typeof data.resend_after === "number" ? data.resend_after : 60,
    emailSent: data.email_sent !== false,
  });
}
