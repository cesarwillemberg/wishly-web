import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/legal-page";
import { PRIVACY_VERSION, assertLegalReady } from "@/lib/legal";
import { privacySections } from "@/lib/legal-text";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Como o Wishly trata os seus dados pessoais.",
  alternates: { canonical: "/privacidade" },
};

export default function PrivacyPage() {
  // Fails a production build while a [PREENCHER] is left, so a half-written text is never published.
  assertLegalReady();
  return (
    <LegalPage
      title="Política de Privacidade"
      version={PRIVACY_VERSION}
      other={{ href: "/termos", label: "Termos de Uso" }}
      sections={privacySections()}
    />
  );
}
