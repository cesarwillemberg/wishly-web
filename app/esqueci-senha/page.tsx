import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forgot-form";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Esqueci a senha",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell tagline="Recupere o acesso à sua conta.">
      <Suspense fallback={<Fallback />}>
        <ForgotForm />
      </Suspense>
    </AuthShell>
  );
}

function Fallback() {
  return (
    <LoadingRegion label="Carregando o formulário" className="flex w-full flex-col">
      <Skeleton className="h-3 w-24 rounded" />
      <Skeleton className="mt-3 h-9 w-56" />
      <Skeleton className="mt-7 h-12" />
      <Skeleton className="mt-4 h-12" />
    </LoadingRegion>
  );
}
