import { Bell, Gift, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";

import { SamplePreview } from "@/components/sample-preview";
import { cn } from "@/lib/utils";

const BENEFITS = [
  { icon: Gift, text: "Listas de desejos com foto e preço da loja, para qualquer ocasião." },
  { icon: Bell, text: "Um aviso quando o preço de um item cai." },
  { icon: ShieldCheck, text: "Compartilhe um link e ninguém compra o mesmo presente." },
];

/**
 * The frame of every page for someone who is not signed in: sign in, sign up, confirm the e-mail and
 * recover the password. A dark brand panel on wide screens, the wordmark on top on phones, and the
 * form in a column that never gets wider than it reads well.
 */
export function AuthShell({
  children,
  panel = "benefits",
  tagline = "Suas listas de desejos, num só lugar.",
  size = "md",
}: {
  children: ReactNode;
  /** The sample list (sign in) or a short list of what Wishly does (the other pages). */
  panel?: "preview" | "benefits";
  /** The line under the wordmark on phones. */
  tagline?: string;
  size?: "md" | "lg";
}) {
  return (
    <>
      <div className="min-h-dvh bg-paper text-ink lg:grid lg:grid-cols-2">
        <aside className="hidden bg-brand px-12 py-12 text-brand-cream lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:justify-between">
          <div>
            <p className="font-display text-[64px] leading-[1.05] font-semibold italic">Wishly</p>
            <p className="mt-3 max-w-md text-lg leading-[1.4] text-on-ink">
              Suas listas de desejos, com foto e preço da loja. Compartilhe um link para ninguém
              comprar o mesmo presente.
            </p>
          </div>
          {panel === "preview" ? (
            <SamplePreview />
          ) : (
            <ul className="max-w-md space-y-5">
              {BENEFITS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-4 text-on-ink">
                  <span
                    aria-hidden
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-cream/10"
                  >
                    <Icon className="size-5 text-brand-cream" />
                  </span>
                  <span className="pt-2 leading-[1.4]">{text}</span>
                </li>
              ))}
            </ul>
          )}
        </aside>
        <main className="px-6 pt-10 pb-[max(2rem,env(safe-area-inset-bottom))] ps-[max(1.5rem,env(safe-area-inset-left))] pe-[max(1.5rem,env(safe-area-inset-right))] lg:grid lg:place-items-center lg:px-8 lg:py-12">
          <div className={cn("mx-auto w-full", size === "lg" ? "max-w-[480px]" : "max-w-[420px]")}>
            <div className="lg:hidden">
              <p className="font-display text-[44px] leading-[1.05] font-semibold italic">Wishly</p>
              <p className="mt-2 leading-[1.4] text-muted">{tagline}</p>
            </div>
            <div className="mt-8 lg:mt-0">{children}</div>
          </div>
        </main>
      </div>
    </>
  );
}

/** The title of an auth page: a small label, the heading and a line that says what happens next. */
export function AuthHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header>
      {eyebrow ? (
        <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">{eyebrow}</p>
      ) : null}
      <h1 className="mt-2 font-display text-[32px] leading-[1.15] font-semibold">{title}</h1>
      {children ? <p className="mt-2 leading-[1.5] text-muted">{children}</p> : null}
    </header>
  );
}
