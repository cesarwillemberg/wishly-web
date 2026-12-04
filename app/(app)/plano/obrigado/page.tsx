import type { Metadata } from "next";

import { CheckoutReturn } from "@/components/plans/checkout-return";
import { checkoutSessionId } from "@/lib/plans";

export const metadata: Metadata = {
  title: "Pagamento | Wishly",
  description: "Confirmação da assinatura do Wishly Plus.",
  robots: { index: false },
};

export default async function Page({ searchParams }: PageProps<"/plano/obrigado">) {
  const sessionId = checkoutSessionId((await searchParams).session_id);
  return <CheckoutReturn key={sessionId ?? ""} sessionId={sessionId} />;
}
