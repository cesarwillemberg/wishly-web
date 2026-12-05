"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { ManageSubscriptionButton } from "@/components/plans/manage-subscription";
import { PixYearNotice } from "@/components/plans/pix-year-notice";
import { Section, StatusLine, errorText, type Status } from "@/components/settings/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { fetchLists, fetchPlan, saveEditableLists } from "@/lib/client-api";
import {
  canManageSubscription,
  isPixYear,
  planLabel,
  showPlanSection,
  toggleEditable,
  usageRows,
  type PlanInfo,
} from "@/lib/plans";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

export function plusUntilText(info: PlanInfo): string | null {
  if (info.plan !== "plus" || !info.plusUntil) return null;
  const until = new Date(info.plusUntil);
  if (Number.isNaN(until.getTime())) return null;
  return isPixYear(info)
    ? `Ativo até ${DATE.format(until)}, sem renovação automática.`
    : `Ativo até ${DATE.format(until)}.`;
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
      <PixYearNotice info={info} className="mt-3" />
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
      {info.restricted ? <EditableListsChooser info={info} /> : null}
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
        {canManageSubscription(info) ? <ManageSubscriptionButton /> : null}
      </div>
    </Section>
  );
}

/** After Plus: which own lists stay editable. The others can still be read, shared and deleted. */
function EditableListsChooser({ info }: { info: PlanInfo }) {
  const queryClient = useQueryClient();
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists, staleTime: 30_000 });
  const max = info.limits.ownLists ?? 2;
  const [chosen, setChosen] = useState<string[]>(info.editableLists);
  const [status, setStatus] = useState<Status>(null);
  const save = useMutation({
    mutationFn: () => saveEditableLists(chosen),
    onSuccess: async (plan) => {
      queryClient.setQueryData(["plan"], plan);
      setStatus({ kind: "ok", text: "Listas editáveis salvas." });
      await queryClient.invalidateQueries({ queryKey: ["lists"] });
      await queryClient.invalidateQueries({ queryKey: ["list"] });
    },
    onError: (reason) =>
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar.") }),
  });
  const own = (lists.data ?? []).filter((list) => list.role === "owner");
  if (own.length <= max) return null;

  return (
    <fieldset className="mt-5 rounded-2xl bg-cream p-4">
      <legend className="font-semibold text-ink">Listas que continuam editáveis</legend>
      <p className="mt-1 text-sm leading-[1.5] text-muted">
        No plano grátis, {max} das suas listas continuam editáveis. As outras ficam só para leitura:
        quem tem o link continua vendo e reservando.
      </p>
      <ul className="mt-3 grid gap-2">
        {own.map((list) => {
          const checked = chosen.includes(list.id);
          return (
            <li key={list.id}>
              <Checkbox
                id={`editable-${list.id}`}
                checked={checked}
                disabled={!checked && chosen.length >= max}
                onChange={() => {
                  setStatus(null);
                  setChosen((current) => toggleEditable(current, list.id, max));
                }}
              >
                {list.name}
              </Checkbox>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        size="sm"
        className="mt-3"
        loading={save.isPending}
        disabled={chosen.length === 0}
        onClick={() => save.mutate()}
      >
        Salvar escolha
      </Button>
      <StatusLine status={status} />
    </fieldset>
  );
}
