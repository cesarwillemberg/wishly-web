"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef } from "react";

import { HomeEvents } from "@/components/events/home-events";
import { ListGrid, NewListButton, useListEditing } from "@/components/lists/list-cards";
import { ListGridSkeleton } from "@/components/lists/skeletons";
import { GettingStartedCard } from "@/components/onboarding/getting-started-card";
import { usePageTour } from "@/components/onboarding/onboarding-provider";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { ApiError, fetchLists } from "@/lib/client-api";
import { homeLists } from "@/lib/lists";
import { TOUR_TARGETS } from "@/lib/onboarding";

/** The home page: the first lists (all of them are on `/listas`), then "Meus eventos". */
export function ListsHome() {
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists });
  const container = useRef<HTMLElement>(null);
  const editing = useListEditing(container);

  usePageTour("home", null, lists.isSuccess && editing.idle);

  return (
    <section ref={container}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[1.05] font-semibold">Suas listas</h1>
        <div className="flex flex-wrap items-center gap-2">
          {lists.data && lists.data.length > 0 ? (
            <Button asChild variant="ghost">
              <Link href="/listas">Ver todas</Link>
            </Button>
          ) : null}
          <NewListButton tour onClick={editing.startCreate} />
        </div>
      </div>
      {lists.isPending ? <ListGridSkeleton /> : null}
      {lists.isError ? (
        <LoadError
          className="mt-6"
          message={
            lists.error instanceof ApiError
              ? lists.error.message
              : "Não foi possível carregar as listas."
          }
          onRetry={() => lists.refetch()}
        />
      ) : null}
      {lists.data ? (
        <GettingStartedCard lists={lists.data} onCreateList={editing.startCreate} />
      ) : null}
      {lists.data && lists.data.length === 0 ? (
        <div
          data-tour={TOUR_TARGETS.lists}
          className="mt-6 rounded-3xl bg-cream p-5 leading-[1.4] text-muted"
        >
          Nenhuma lista ainda. Crie a primeira e comece a guardar o que você quer.
        </div>
      ) : null}
      {lists.data && lists.data.length > 0 ? (
        <ListGrid
          lists={homeLists(lists.data)}
          tour={TOUR_TARGETS.lists}
          className="mt-5"
          onRename={editing.startRename}
          onDelete={editing.startDelete}
        />
      ) : null}
      <HomeEvents />
      {editing.dialogs}
    </section>
  );
}
