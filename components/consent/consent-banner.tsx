"use client";

import Link from "next/link";
import { useRef } from "react";

import { play, useGSAP } from "@/components/motion/gsap";
import { usePresence } from "@/components/motion/use-presence";
import { Button } from "@/components/ui/button";
import { ACCEPT_ALL, REJECT_OPTIONAL } from "@/lib/consent";
import { DURATION, EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { saveConsent, useConsent } from "./consent-store";

/**
 * The cookie notice: a card at the bottom edge, shown until the person chooses. It does not trap
 * the focus or block the site, and the three buttons look the same, so refusing is as easy as
 * accepting. It sits above the new-version notice (z-40) and below dialogs (z-50).
 */
export function ConsentBanner({
  onCustomize,
  onCustomizeIntent,
}: {
  onCustomize: () => void;
  onCustomizeIntent: () => void;
}) {
  const { ready, consent } = useConsent();
  const visible = ready && !consent;
  const [present, done] = usePresence(visible);
  const card = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!present || !card.current) return;
      if (visible) {
        play(
          card.current,
          { yPercent: 40, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: DURATION.slow,
            ease: EASE.enter,
            overwrite: true,
            clearProps: "transform,opacity",
          },
          card.current,
        );
      } else {
        play(
          card.current,
          null,
          {
            yPercent: 40,
            opacity: 0,
            duration: DURATION.base,
            ease: EASE.exit,
            overwrite: true,
            onComplete: done,
          },
          card.current,
        );
      }
    },
    { dependencies: [visible, present] },
  );

  if (!present) return null;

  return (
    <div
      role="region"
      aria-label="Aviso de cookies"
      aria-hidden={!visible || undefined}
      inert={!visible || undefined}
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]",
      )}
    >
      <div
        ref={card}
        data-motion="consent-banner"
        className="pointer-events-auto flex w-full max-w-3xl flex-col gap-4 rounded-2xl border border-line bg-cream p-4 text-ink shadow-[0_12px_40px_rgb(0_0_0/0.25)] sm:p-5"
      >
        <div className="min-w-0">
          <p className="font-semibold">Cookies no Wishly</p>
          <p className="mt-1 text-sm text-muted">
            Usamos um cookie essencial para manter você conectado. Com a sua permissão, usamos
            também cookies de estatísticas e de marketing para entender o uso do site e medir
            anúncios. Você pode mudar de ideia quando quiser. Leia os{" "}
            <Link
              href="/termos"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-accent underline underline-offset-2"
            >
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link
              href="/privacidade"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-accent underline underline-offset-2"
            >
              Política de Privacidade
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="sm:flex-1"
            onClick={() => saveConsent(ACCEPT_ALL)}
          >
            Aceitar todos
          </Button>
          <Button
            type="button"
            variant="outline"
            className="sm:flex-1"
            onClick={() => saveConsent(REJECT_OPTIONAL)}
          >
            Recusar não essenciais
          </Button>
          <Button
            type="button"
            variant="outline"
            className="sm:flex-1"
            onPointerEnter={onCustomizeIntent}
            onFocus={onCustomizeIntent}
            onClick={onCustomize}
          >
            Personalizar
          </Button>
        </div>
      </div>
    </div>
  );
}
