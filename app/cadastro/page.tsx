import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { SITE_NAME } from "@/lib/seo";

const description = "Crie a sua conta no Wishly e monte listas de desejos para compartilhar.";

export const metadata: Metadata = {
  title: "Criar conta",
  description,
  alternates: { canonical: "/cadastro" },
  openGraph: {
    title: `Criar conta · ${SITE_NAME}`,
    description,
    url: "/cadastro",
    type: "website",
    locale: "pt_BR",
  },
};

export default function SignupPage() {
  return (
    <AuthShell size="lg" tagline="Crie a sua conta e comece a sua primeira lista.">
      <Suspense fallback={<Fallback />}>
        <SignupForm />
      </Suspense>
    </AuthShell>
  );
}

function Fallback() {
  return (
    <LoadingRegion label="Carregando o formulário" className="flex w-full flex-col">
      <Skeleton className="h-3 w-20 rounded" />
      <Skeleton className="mt-3 h-9 w-64" />
      <Skeleton className="mt-6 h-1.5 rounded-full" />
      <Skeleton className="mt-7 h-12" />
      <Skeleton className="mt-4 h-12" />
      <Skeleton className="mt-4 h-12" />
      <Skeleton className="mt-4 h-12" />
    </LoadingRegion>
  );
}
