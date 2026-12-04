"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { ManageSubscriptionButton } from "@/components/plans/manage-subscription";
import { Section } from "@/components/settings/section";
import { Button } from "@/components/ui/button";
import { fetchPlan } from "@/lib/client-api";
import { planLabel, showPlanSection, usageRows, type PlanInfo } from "@/lib/plans";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export function plusUntilText(info: PlanInfo): string | null {
  if (info.plan !== "plus" || !info.plusUntil) return null;
  const until = new Date(info.plusUntil);
  return Number.isNaN(until.getTime()) ? null : `Ativo até ${DATE.format(until)}.`;
}

/** What the account's plan allows and how much of it is in use. Hidden until the plans start. */
export function PlanSection() {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  const info = plan.data;
  if (!info || !showPlanSection(info)) return null;
  const until = plusUntilText(info);

  return (
    <Section title="Plano" id="plano">
      <p className="mt-3 font-semibold text-ink" data-testid="plan-name">
        {planLabel(info.plan)}
      </p>
      {until ? <p className="mt-1 text-sm text-muted">{until}</p> : null}
      <ul className="mt-4 grid gap-3">
        {usageRows(info).map((row) => (
          <li key={row.id}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span>{row.label}</span>
              <span className={row.full ? "font-bold text-accent" : "text-muted"}>{row.value}</span>
            </div>
            {row.limit !== null ? (
              <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-control/40">
                <div
                  className="h-full rounded-full bg-accent"
                  style={{ width: `${Math.round(row.ratio * 100)}%` }}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      {info.legacy && info.plan === "free" ? (
        <p className="mt-3 text-sm leading-[1.5] text-muted">
          Sua conta é de antes dos planos: você continua com tudo o que já tem, mas não cria nada
          além dos limites do plano grátis.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap items-start gap-2">
        <Button asChild variant={info.plan === "plus" ? "outline" : "default"}>
          <Link href="/plano">
            {info.plan === "plus" ? "Ver o seu plano" : "Conhecer o Wishly Plus"}
          </Link>
        </Button>
        {info.plusStatus ? <ManageSubscriptionButton /> : null}
      </div>
    </Section>
  );
}
