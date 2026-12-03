import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/reset-form";

export const metadata: Metadata = {
  title: "Nova senha",
  // The link carries a secret in its address, so no search engine or other site should keep it.
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell tagline="Crie uma nova senha para a sua conta.">
      <ResetForm />
    </AuthShell>
  );
}
