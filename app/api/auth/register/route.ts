import { registerAccount } from "@/lib/api/auth";
import { PENDING_COOKIE, pendingCookieOptions } from "@/lib/auth/cookie";
import { fail, guardPost, readRecord, reply } from "@/lib/auth/route-helpers";
import { clientIpHeaders } from "@/lib/client-ip";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/legal";

// Only these fields go to the API; anything else the browser sends is dropped.
const FIELDS = [
  "email",
  "password",
  "full_name",
  "birth_date",
  "gender",
  "cpf",
  "country",
  "postal_code",
  "state",
  "city",
  "district",
  "street",
  "number",
  "complement",
  "accept_terms",
  "accept_privacy",
] as const;

export async function POST(request: Request) {
  const refused = await guardPost(request, { bots: true });
  if (refused) return refused;
  const record = await readRecord(request);
  if (!record) return fail("Não entendemos esse pedido.", 400);

  const body: Record<string, unknown> = {};
  for (const field of FIELDS) body[field] = record[field] ?? null;
  // The versions come from this deploy's own legal pages, so what is accepted is what was shown.
  body.terms_version = TERMS_VERSION;
  body.privacy_version = PRIVACY_VERSION;

  const result = await registerAccount(body, clientIpHeaders(request));
  if (result.kind === "error") return fail(result.message, result.status);

  const { pending } = result;
  const response = reply(
    {
      next: "/confirmar-email",
      maskedEmail: pending.maskedEmail,
      resendAfter: pending.resendAfter,
      emailSent: pending.emailSent,
    },
    201,
  );
  response.cookies.set(PENDING_COOKIE, pending.token, pendingCookieOptions(request));
  return response;
}
