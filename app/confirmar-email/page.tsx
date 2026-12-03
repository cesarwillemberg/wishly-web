import { io } from "next/cache";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { fetchPendingStatus } from "@/lib/api/auth";
import { PENDING_COOKIE } from "@/lib/auth/cookie";

export const metadata: Metadata = {
  title: "Confirmar e-mail",
  robots: { index: false, follow: false },
};

export default function ConfirmEmailPage() {
  return (
    <AuthShell tagline="Falta só confirmar o seu e-mail.">
      <Suspense fallback={<Fallback />}>
        <Content />
      </Suspense>
    </AuthShell>
  );
}

async function Content() {
  await io();
  const token = (await cookies()).get(PENDING_COOKIE)?.value;
  if (!token) redirect("/entrar");
  const status = await fetchPendingStatus(token);
  if (status.status === "invalid") redirect("/entrar");
  if (status.status === "unreachable") {
    return (
      <FormAlert>
        Não foi possível carregar esta página agora. {status.message} Recarregue para tentar de
        novo.
      </FormAlert>
    );
  }
  return (
    <VerifyEmailForm
      maskedEmail={status.maskedEmail}
      resendAfter={status.resendAfter}
      hasCode={status.hasCode}
    />
  );
}

function Fallback() {
  return (
    <LoadingRegion label="Carregando" className="flex w-full flex-col">
      <Skeleton className="size-14 rounded-2xl" />
      <Skeleton className="mt-5 h-3 w-24 rounded" />
      <Skeleton className="mt-3 h-9 w-64" />
      <Skeleton className="mt-7 h-14" />
      <Skeleton className="mt-4 h-12" />
    </LoadingRegion>
  );
}
