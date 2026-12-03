import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/legal-page";
import { TERMS_VERSION, assertLegalReady } from "@/lib/legal";
import { termsSections } from "@/lib/legal-text";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "As regras de uso do Wishly.",
  alternates: { canonical: "/termos" },
};

export default function TermsPage() {
  // Fails a production build while a [PREENCHER] is left, so a half-written text is never published.
  assertLegalReady();
  return (
    <LegalPage
      title="Termos de Uso"
      version={TERMS_VERSION}
      other={{ href: "/privacidade", label: "Política de Privacidade" }}
      sections={termsSections()}
    />
  );
}
