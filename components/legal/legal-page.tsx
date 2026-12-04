import Link from "next/link";

import { ConsentPreferencesLink } from "@/components/consent/preferences-link";
import { FormAlert } from "@/components/ui/form-alert";
import { LEGAL_UPDATED, legalPlaceholders } from "@/lib/legal";
import type { LegalSection } from "@/lib/legal-text";

/** A long text page for the Terms and the Privacy Policy, readable on a phone and on a desktop. */
export function LegalPage({
  title,
  version,
  other,
  sections,
}: {
  title: string;
  version: string;
  other: { href: string; label: string };
  sections: LegalSection[];
}) {
  const pending = legalPlaceholders().length;
  return (
    <div className="min-h-dvh bg-paper text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-[720px] items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="font-display text-[26px] leading-none font-semibold italic focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
          >
            Wishly
          </Link>
          <Link
            href="/entrar"
            className="rounded text-[15px] font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
          >
            Entrar
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-6 pt-10 pb-[max(4rem,env(safe-area-inset-bottom))]">
        <h1 className="font-display text-[36px] leading-[1.1] font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">
          Versão {version} · Atualizada em {LEGAL_UPDATED}
        </p>
        {pending > 0 ? (
          <FormAlert kind="info" className="mt-6">
            Rascunho para revisão: {pending} campo{pending > 1 ? "s" : ""} marcado
            {pending > 1 ? "s" : ""} com [PREENCHER] ainda precisa{pending > 1 ? "m" : ""} ser
            preenchido{pending > 1 ? "s" : ""}, e o texto deve ser revisado por um advogado antes de
            valer. Esta página não pode ir ao ar em produção assim.
          </FormAlert>
        ) : null}
        <div className="mt-8 space-y-9">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="font-display text-[22px] leading-[1.25] font-semibold">
                {section.title}
              </h2>
              {section.paragraphs?.map((text) => (
                <p key={text} className="mt-3 leading-[1.65] text-ink/90">
                  {text}
                </p>
              ))}
              {section.items ? (
                <ul className="mt-3 list-disc space-y-2 ps-5 leading-[1.6] text-ink/90 marker:text-muted">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
        <p className="mt-12 border-t border-line pt-6 text-[15px] text-muted">
          Veja também:{" "}
          <Link
            href={other.href}
            className="rounded font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
          >
            {other.label}
          </Link>
          {" · "}
          <ConsentPreferencesLink />
        </p>
      </main>
    </div>
  );
}
