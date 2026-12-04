"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { ApiError, openBillingPortal } from "@/lib/client-api";

/** Opens Stripe's customer portal, where the subscription is cancelled or the card changed. */
export function ManageSubscriptionButton({ className }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open() {
    setBusy(true);
    setError(null);
    try {
      window.location.assign(await openBillingPortal());
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Não foi possível abrir agora.");
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <Button type="button" variant="outline" loading={busy} onClick={() => void open()}>
        Gerenciar assinatura
      </Button>
      {error ? (
        <p className="mt-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
