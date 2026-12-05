import {
  Bell,
  BookOpen,
  ClipboardPaste,
  Coffee,
  Gift,
  Headphones,
  Link2,
  Mail,
  Shuffle,
} from "lucide-react";
import type { ReactNode } from "react";

import { priceDropText } from "@/lib/landing";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/*
  Drawings of the app made with the site's own pieces, so they follow the light and dark themes and
  never go out of date in color. Decorative: hidden from screen readers (the section text says the
  same), and made only of div/p/span. No article, heading or link, which the e2e suite counts.
  The names and prices are made up.
*/

function Frame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      aria-hidden
      data-reveal
      className={cn("rounded-3xl bg-cream p-5 select-none sm:p-7", className)}
    >
      {children}
    </div>
  );
}

function Thumb({ icon: Icon, tone }: { icon: typeof Coffee; tone: "note" | "chip" | "line" }) {
  return (
    <span
      className={cn(
        "grid size-14 shrink-0 place-items-center rounded-xl",
        tone === "note" && "bg-note",
        tone === "chip" && "bg-chip",
        tone === "line" && "bg-line",
      )}
    >
      <Icon className="size-6 text-ink/70" />
    </span>
  );
}

function Pill({ children, tone }: { children: ReactNode; tone: "forest" | "muted" | "accent" }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
        tone === "forest" && "bg-forest/12 text-forest",
        tone === "muted" && "bg-paper text-muted",
        tone === "accent" && "bg-accent/12 text-accent",
      )}
    >
      {children}
    </span>
  );
}

export function LinkIllustration() {
  return (
    <Frame>
      <div className="flex items-center gap-2 rounded-xl border border-control bg-surface px-3 py-3">
        <Link2 className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-sm text-ink">
          sualoja.com.br/cafeteira-italiana-6-xicaras
        </span>
        <span className="flex shrink-0 items-center gap-1 rounded-md bg-accent px-2 py-1 text-xs font-bold text-on-accent">
          <ClipboardPaste className="size-3.5" />
          Colar
        </span>
      </div>
      <div className="mx-auto my-3 h-6 w-px bg-line" />
      <div className="flex gap-4 rounded-2xl border border-line bg-surface p-4">
        <Thumb icon={Coffee} tone="note" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">Cafeteira italiana 6 xícaras</p>
          <p className="mt-0.5 text-sm text-muted">sualoja.com.br</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold text-forest">
              {formatMoney(129, "BRL")}
            </span>
            <Pill tone="muted">Prioridade alta</Pill>
            <Pill tone="muted">Cor: vermelha</Pill>
          </div>
        </div>
      </div>
    </Frame>
  );
}

/** Price samples, oldest first. The line drops from the first to the last. */
const HISTORY = [159, 159, 152, 165, 149, 149, 129] as const;

export function PriceIllustration() {
  const max = 170;
  const min = 120;
  const width = 300;
  const height = 120;
  const step = width / (HISTORY.length - 1);
  const y = (value: number) => ((max - value) / (max - min)) * height;
  const points = HISTORY.map((value, index) => `${index * step},${y(value)}`).join(" ");
  const first = HISTORY[0];
  const last = HISTORY[HISTORY.length - 1];
  return (
    <Frame>
      <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/12">
          <Bell className="size-5 text-accent" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">Baixou o preço</p>
          <p className="mt-0.5 text-sm leading-[1.45] text-muted">
            {priceDropText("Cafeteira italiana", first, last)}
          </p>
        </div>
      </div>
      <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-semibold text-muted">Histórico de preço</p>
          <p className="font-display text-lg font-semibold text-forest">
            {formatMoney(last, "BRL")}
          </p>
        </div>
        <svg
          viewBox={`-6 -6 ${width + 12} ${height + 12}`}
          className="mt-3 h-auto w-full overflow-visible"
          role="presentation"
        >
          {[0, 0.5, 1].map((line) => (
            <line
              key={line}
              x1={0}
              x2={width}
              y1={line * height}
              y2={line * height}
              className="stroke-line"
              strokeDasharray="4 6"
            />
          ))}
          <polygon points={`0,${height} ${points} ${width},${height}`} className="fill-forest/10" />
          <polyline
            points={points}
            fill="none"
            className="stroke-forest"
            strokeWidth={3}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle cx={width} cy={y(last)} r={6} className="fill-forest" />
        </svg>
        <div className="mt-2 flex justify-between text-xs text-muted">
          <span>Quando você salvou: {formatMoney(first, "BRL")}</span>
          <span>Hoje</span>
        </div>
      </div>
    </Frame>
  );
}

const SHARED_ROWS = [
  { name: "Fone de ouvido sem fio", icon: Headphones, tone: "chip", taken: true },
  { name: "Cafeteira italiana", icon: Coffee, tone: "note", taken: false },
  { name: "Livro de receitas", icon: BookOpen, tone: "line", taken: true },
] as const;

export function ShareIllustration() {
  return (
    <Frame>
      <div className="ms-auto max-w-[300px] rounded-2xl rounded-br-md bg-chip px-4 py-3 text-sm">
        <p className="font-semibold">Minha lista de aniversário</p>
        <p className="mt-1 flex items-center gap-1.5 text-muted">
          <Link2 className="size-3.5 shrink-0" />
          <span className="truncate">wishly…/l/aniversario-da-ana</span>
        </p>
      </div>
      <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
        {SHARED_ROWS.map((row) => (
          <div key={row.name} className="flex items-center gap-3 p-3">
            <Thumb icon={row.icon} tone={row.tone} />
            <span className="min-w-0 flex-1 truncate font-semibold">{row.name}</span>
            {row.taken ? (
              <Pill tone="forest">Reservado</Pill>
            ) : (
              <span className="shrink-0 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-on-accent">
                Reservar
              </span>
            )}
          </div>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-2 text-sm text-muted">
        <Gift className="size-4 shrink-0" />
        Ninguém precisa de conta para reservar.
      </p>
    </Frame>
  );
}

const MEMBERS = [
  { initials: "AN", name: "Ana (você)", role: "Dono" },
  { initials: "BR", name: "Bruno", role: "Pode editar" },
  { initials: "CA", name: "Carla", role: "Só pode ver" },
] as const;

export function MembersIllustration() {
  return (
    <Frame>
      <p className="font-display text-xl font-semibold">Casa nova</p>
      <p className="mt-0.5 text-sm text-muted">3 pessoas nesta lista</p>
      <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-surface">
        {MEMBERS.map((member) => (
          <div key={member.name} className="flex items-center gap-3 p-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-avatar text-sm font-bold text-brand-cream">
              {member.initials}
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold">{member.name}</span>
            <Pill tone={member.role === "Dono" ? "accent" : "muted"}>{member.role}</Pill>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-dashed border-control p-3 text-sm">
        <Mail className="size-4 shrink-0 text-muted" />
        <span className="min-w-0 flex-1 truncate text-muted">
          Convite enviado para dani@exemplo.com
        </span>
      </div>
    </Frame>
  );
}

/** The secret Santa on the dark panel: who joined and the name that was drawn. */
export function SantaIllustration() {
  const joined = 6;
  const total = 8;
  return (
    <div aria-hidden data-reveal className="grid grid-cols-1 gap-4 select-none">
      <div className="rounded-3xl border border-white/12 bg-white/5 p-5 sm:p-6">
        <p className="font-display text-2xl font-semibold">Amigo secreto da família</p>
        <p className="mt-1 text-sm text-on-ink-muted">
          24 de dezembro · de {formatMoney(50, "BRL")} a {formatMoney(100, "BRL")}
        </p>
        <div className="mt-4 flex items-center justify-between text-sm">
          <span className="text-on-ink">
            {joined} de {total} já entraram
          </span>
          <span className="flex items-center gap-1.5 rounded-full bg-[#8fcbb2]/15 px-2.5 py-1 text-xs font-bold text-[#8fcbb2]">
            <Shuffle className="size-3.5" />
            Pronto para sortear
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-[#8fcbb2]"
            style={{ width: `${(joined / total) * 100}%` }}
          />
        </div>
      </div>
      <div className="rounded-3xl bg-brand-cream p-6 text-center text-[#241c17]">
        <p className="text-sm font-semibold text-[#6e6258]">Você tirou</p>
        <p className="mt-1 font-display text-[40px] leading-none font-semibold italic">Tia Rosa</p>
        <p className="mt-3 text-sm text-[#6e6258]">
          Ela quer: um livro de receitas e uma caneca grande.
        </p>
      </div>
    </div>
  );
}
