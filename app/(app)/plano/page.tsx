import type { Metadata } from "next";

import { PlansPage } from "@/components/plans/plans-page";

export const metadata: Metadata = {
  title: "Planos | Wishly",
  description: "Compare o plano grátis com o Wishly Plus.",
  alternates: { canonical: "/plano" },
};

export default function Page() {
  return <PlansPage />;
}
