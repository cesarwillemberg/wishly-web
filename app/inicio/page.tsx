import type { Metadata } from "next";

import { FeatureSections } from "@/components/landing/feature-sections";
import { FinalCta } from "@/components/landing/final-cta";
import { HowItWorks } from "@/components/landing/how-it-works";
import { LandingFaq } from "@/components/landing/landing-faq";
import { LandingFooter } from "@/components/landing/landing-footer";
import { LandingHeader } from "@/components/landing/landing-header";
import { LandingHero } from "@/components/landing/landing-hero";
import { LandingPlans } from "@/components/landing/landing-plans";
import { LandingReveal } from "@/components/landing/reveal";
import { SantaSection } from "@/components/landing/santa-section";
import { SiteJsonLd } from "@/components/site-json-ld";
import { faqJsonLd } from "@/lib/landing";
import { SITE_NAME, jsonLdScript } from "@/lib/seo";

/*
  The landing page. proxy.ts shows it at `/` to visitors without a session (a rewrite, so the address
  stays `/`); with a session `/` is the list home. A direct visit to /inicio is sent back to `/`.
  Nothing here depends on the visitor, so the page is built once.
*/

const title = "Wishly: listas de desejos com foto e preço da loja";
const description =
  "Crie listas de desejos com foto e preço de qualquer loja, receba aviso quando o preço cai, compartilhe sem presente repetido e organize o amigo secreto. Grátis para começar.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    url: "/",
    type: "website",
    locale: "pt_BR",
    siteName: SITE_NAME,
    images: [{ url: "/og-v2.jpg", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og-v2.jpg"],
  },
};

const MAIN_ID = "conteudo";

export default function LandingPage() {
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <SiteJsonLd />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd()) }}
      />
      <LandingHeader />
      <main id={MAIN_ID} tabIndex={-1} className="outline-none">
        <LandingHero />
        <HowItWorks />
        <FeatureSections />
        <SantaSection />
        <LandingPlans />
        <LandingFaq />
        <FinalCta />
      </main>
      <LandingFooter />
      <LandingReveal rootId={MAIN_ID} />
    </div>
  );
}
