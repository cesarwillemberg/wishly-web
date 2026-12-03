import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { SiteJsonLd } from "@/components/site-json-ld";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { SITE_NAME } from "@/lib/seo";

const description = "Entre no Wishly para ver suas listas de desejos.";

export const metadata: Metadata = {
  title: "Entrar",
  description,
  alternates: { canonical: "/entrar" },
  openGraph: {
    title: `Entrar · ${SITE_NAME}`,
    description,
    url: "/entrar",
    type: "website",
    locale: "pt_BR",
    images: [{ url: "/og-v2.jpg", width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: `Entrar · ${SITE_NAME}`,
    description,
    images: ["/og-v2.jpg"],
  },
};

export default function EntrarPage() {
  return (
    <>
      <SiteJsonLd />
      <AuthShell panel="preview" tagline="Entre para guardar suas listas neste aparelho.">
        <Suspense fallback={<AuthFallback />}>
          <LoginForm />
        </Suspense>
      </AuthShell>
    </>
  );
}

function AuthFallback() {
  return (
    <LoadingRegion label="Carregando o formulário" className="flex w-full flex-col">
      <Skeleton className="h-3 w-16 rounded" />
      <Skeleton className="mt-3 h-9 w-56" />
      <Skeleton className="mt-7 h-5 w-16 rounded" />
      <Skeleton className="mt-1.5 h-12" />
      <Skeleton className="mt-4 h-5 w-16 rounded" />
      <Skeleton className="mt-1.5 h-12" />
      <Skeleton className="mt-4 h-6" />
      <Skeleton className="mt-4 h-12" />
    </LoadingRegion>
  );
}
