"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ACCEPT_ALL, CONSENT_CATEGORIES, REJECT_OPTIONAL, type ConsentChoice } from "@/lib/consent";

import { saveConsent, useConsent } from "./consent-store";

function Switch({
  id,
  checked,
  label,
  hint,
  onChange,
}: {
  id: string;
  checked: boolean;
  label: string;
  hint: ReactNode;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p id={`${id}-label`} className="font-semibold">
          {label}
        </p>
        <p className="mt-0.5 text-sm text-muted">{hint}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none ${checked ? "bg-accent" : "bg-control"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

/**
 * The switches start from the saved choice and are off when there is none: nothing is ticked on
 * the person's behalf. The caller remounts it (`key`) each time it opens.
 */
export function ConsentPreferences({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { consent } = useConsent();
  const [choice, setChoice] = useState<ConsentChoice>({
    statistics: consent?.statistics ?? false,
    marketing: consent?.marketing ?? false,
  });

  function save(next: ConsentChoice) {
    saveConsent(next);
    onClose();
  }

  return (
    <Modal open={open} title="Preferências de cookies" onClose={onClose}>
      <h2 className="font-display text-2xl font-semibold">Preferências de cookies</h2>
      <p className="mt-2 text-sm text-muted">
        Escolha o que o Wishly pode usar. Você muda isso quando quiser, em Configurações ou no link
        “Preferências de cookies”. Detalhes na{" "}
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

      <div className="mt-3 divide-y divide-line border-y border-line">
        <div className="flex items-start justify-between gap-4 py-3">
          <div>
            <p className="font-semibold">Necessários</p>
            <p className="mt-0.5 text-sm text-muted">
              Mantêm você conectado, guardam o andamento do cadastro e lembram esta escolha. O site
              não funciona sem eles.
            </p>
          </div>
          <span className="mt-0.5 shrink-0 text-sm font-semibold text-muted">Sempre ativos</span>
        </div>
        <Switch
          id="consent-statistics"
          checked={choice.statistics}
          label={CONSENT_CATEGORIES.statistics.title}
          hint={`Mostram como o site é usado, para melhorá-lo. Ferramentas: ${CONSENT_CATEGORIES.statistics.tools.join(", ")}.`}
          onChange={(value) => setChoice((current) => ({ ...current, statistics: value }))}
        />
        <Switch
          id="consent-marketing"
          checked={choice.marketing}
          label={CONSENT_CATEGORIES.marketing.title}
          hint={`Medem anúncios e a chegada de visitantes por eles. Ferramentas: ${CONSENT_CATEGORIES.marketing.tools.join(", ")}.`}
          onChange={(value) => setChoice((current) => ({ ...current, marketing: value }))}
        />
      </div>

      <div className="mt-5 flex flex-col gap-2">
        <Button type="button" onClick={() => save(choice)}>
          Salvar escolhas
        </Button>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            className="sm:flex-1"
            onClick={() => save(ACCEPT_ALL)}
          >
            Aceitar todos
          </Button>
          <Button
            type="button"
            variant="outline"
            className="sm:flex-1"
            onClick={() => save(REJECT_OPTIONAL)}
          >
            Recusar não essenciais
          </Button>
        </div>
      </div>
    </Modal>
  );
}
