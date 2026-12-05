"use client";

import { Check, Copy, QrCode } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import type { PixInfo } from "@/lib/custom-events";
import { formatPixKey, PIX_KEY_LABELS, pixPayload } from "@/lib/pix";
import { cn } from "@/lib/utils";

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The QR code of a "Pix copia e cola" text, drawn in the browser. */
function PixQr({ payload }: { payload: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void import("qrcode").then(({ toDataURL }) =>
      toDataURL(payload, { margin: 1, width: 220, errorCorrectionLevel: "M" }).then(
        (url) => live && setSrc(url),
        () => live && setSrc(null),
      ),
    );
    return () => {
      live = false;
    };
  }, [payload]);
  if (!src) return <span aria-hidden className="block size-[180px] rounded-xl bg-paper" />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a data URL drawn here, nothing to optimize
    <img
      src={src}
      alt="QR code do Pix"
      width={180}
      height={180}
      className="size-[180px] rounded-xl bg-white p-1"
    />
  );
}

/**
 * The Pix of an event: the key with "Copiar", and a static QR code (no amount) any bank app reads.
 * The money goes straight to the organizer; Wishly never sees it.
 */
export function PixCard({ pix, className }: { pix: PixInfo; className?: string }) {
  const payload = pixPayload(pix);
  const [copied, setCopied] = useState<"key" | "code" | null>(null);
  const [failed, setFailed] = useState(false);

  async function copyText(text: string, which: "key" | "code") {
    const ok = await copy(text);
    setFailed(!ok);
    setCopied(ok ? which : null);
  }

  return (
    <section
      aria-labelledby="event-pix"
      className={cn("rounded-2xl bg-cream p-5", className)}
      data-testid="event-pix"
    >
      <h2 id="event-pix" className="flex items-center gap-2 text-lg font-semibold">
        <QrCode aria-hidden className="size-5" />
        Contribua por Pix
      </h2>
      <p className="mt-1 text-sm text-muted">
        O valor vai direto para {pix.name}. O Wishly não recebe nem guarda o dinheiro.
      </p>
      <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        {payload ? <PixQr payload={payload} /> : null}
        <div className="min-w-0">
          <p className="text-sm text-muted">{PIX_KEY_LABELS[pix.keyType]}</p>
          <p className="font-semibold break-all" data-testid="event-pix-key">
            {formatPixKey(pix.key, pix.keyType)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {pix.name} · {pix.city}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyText(pix.key, "key")}
            >
              {copied === "key" ? <Check /> : <Copy />}
              {copied === "key" ? "Chave copiada" : "Copiar chave"}
            </Button>
            {payload ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void copyText(payload, "code")}
              >
                {copied === "code" ? <Check /> : <Copy />}
                {copied === "code" ? "Código copiado" : "Pix copia e cola"}
              </Button>
            ) : null}
          </div>
          {failed ? (
            <p className="mt-2 text-sm text-danger" role="alert">
              Não foi possível copiar. Selecione a chave acima.
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
