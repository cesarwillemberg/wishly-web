"use client";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

/** Asks before something that cannot be undone. `busy` keeps it open and locked while the request runs. */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      open={open}
      title="Confirmar ação"
      onClose={() => {
        if (!busy) onCancel();
      }}
    >
      {error ? (
        <p className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-muted">{description}</p>
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
          Cancelar
        </Button>
        <Button
          type="button"
          className="bg-danger text-on-accent hover:bg-danger/90"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Aguarde…" : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
