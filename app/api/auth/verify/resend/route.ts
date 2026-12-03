import { callApi } from "@/lib/api/call";
import { pendingFailure, pendingToken } from "@/lib/auth/pending-route";
import { fail, guardPost, reply } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";

export async function POST(request: Request) {
  const refused = await guardPost(request, { bots: true });
  if (refused) return refused;
  const token = await pendingToken();
  if (!token)
    return fail("Entre de novo para receber outro código.", 401, { code: "pending_expired" });

  const answer = await callApi("/api/auth/verify/resend", {
    token,
    extra: clientIpHeaders(request),
  });
  if (!answer.ok) return pendingFailure(request, answer);
  const data = (answer.data ?? {}) as Record<string, unknown>;
  return reply({
    resendAfter: typeof data.resend_after === "number" ? data.resend_after : 60,
    emailSent: data.email_sent !== false,
  });
}
