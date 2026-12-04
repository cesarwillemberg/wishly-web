"use client";

import { useQuery } from "@tanstack/react-query";
import { Gift, Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { ApiError, fetchSantaGroups } from "@/lib/client-api";
import { formatEventDate, type GroupSummary } from "@/lib/secret-santa";

export const SANTA_GROUPS_KEY = ["santa-groups"] as const;

/** "Meus amigos secretos": the organizer's groups and the way to create one. */
export function SantaGroupsPage() {
  const groups = useQuery({ queryKey: SANTA_GROUPS_KEY, queryFn: fetchSantaGroups });

  return (
    <div className="mx-auto w-full max-w-[720px] pb-8">
      <Link href="/" className="text-sm font-semibold text-muted">
        Suas listas
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[1.05] font-semibold">Amigo secreto</h1>
        <Button asChild>
          <Link href="/amigo-secreto/novo">
            <Plus />
            Criar amigo secreto
          </Link>
        </Button>
      </div>
      <p className="mt-2 text-muted">
        Monte o grupo, mande o link no WhatsApp e sorteie. Ninguém precisa de conta para entrar.
      </p>

      <div className="mt-6">
        {groups.isPending ? (
          <LoadingRegion label="Carregando seus amigos secretos" className="flex flex-col gap-3">
            {[0, 1].map((index) => (
              <span key={index} className="block rounded-2xl bg-cream p-5">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="mt-3 h-4 w-32" />
              </span>
            ))}
          </LoadingRegion>
        ) : groups.isError ? (
          <LoadError
            message={
              groups.error instanceof ApiError
                ? groups.error.message
                : "Não foi possível carregar seus grupos."
            }
            onRetry={() => void groups.refetch()}
          />
        ) : groups.data.length === 0 ? (
          <div className="rounded-2xl bg-cream p-6 text-center">
            <Gift aria-hidden className="mx-auto size-10 text-accent" />
            <p className="mt-3 font-semibold">Nenhum amigo secreto ainda</p>
            <p className="mt-1 text-sm text-muted">
              Crie o primeiro em menos de um minuto. Valor e data dá para combinar depois.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {groups.data.map((group) => (
              <li key={group.id}>
                <GroupRow group={group} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function GroupRow({ group }: { group: GroupSummary }) {
  return (
    <section
      aria-labelledby={`santa-${group.id}`}
      className="relative rounded-2xl bg-cream p-5 transition-colors focus-within:ring-[1.4px] focus-within:ring-accent hover:bg-surface"
    >
      <h2 id={`santa-${group.id}`} className="font-display text-xl font-semibold">
        <Link
          href={`/amigo-secreto/${group.id}`}
          className="outline-none after:absolute after:inset-0 after:rounded-2xl"
        >
          {group.name}
        </Link>
      </h2>
      <p className="mt-1 text-sm text-muted">
        {group.joined} de {group.total} já entraram
        {" · "}
        {group.status === "drawn" ? "Sorteio feito" : "Aguardando o sorteio"}
      </p>
      {group.eventAt ? (
        <p className="mt-1 text-sm text-muted">{formatEventDate(group.eventAt)}</p>
      ) : null}
    </section>
  );
}
