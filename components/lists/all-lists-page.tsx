"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useDeferredValue, useRef, useState } from "react";

import { ListGrid, NewListButton, useListEditing } from "@/components/lists/list-cards";
import { ListGridSkeleton } from "@/components/lists/skeletons";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { ApiError, fetchLists } from "@/lib/client-api";
import type { WishList } from "@/lib/domain";
import { searchLists, splitLists } from "@/lib/lists";

/** `/listas`: every list of the account, searchable, split by who owns it. */
export function AllListsPage() {
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists });
  const container = useRef<HTMLDivElement>(null);
  const editing = useListEditing(container);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);

  const found = lists.data ? searchLists(lists.data, deferredQuery) : [];
  const { mine, shared } = splitLists(found);

  return (
    <div ref={container} className="pb-8">
      <Link href="/" className="text-sm font-semibold text-muted">
        Início
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-[32px] leading-[1.05] font-semibold">Suas listas</h1>
        <NewListButton onClick={editing.startCreate} />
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
          onRetry={() => void lists.refetch()}
        />
      ) : null}
      {lists.data && lists.data.length === 0 ? (
        <div className="mt-6 rounded-3xl bg-cream p-5 leading-[1.4] text-muted">
          Nenhuma lista ainda. Crie a primeira e comece a guardar o que você quer.
        </div>
      ) : null}
      {lists.data && lists.data.length > 0 ? (
        <>
          <Input
            type="search"
            aria-label="Buscar listas"
            placeholder="Buscar pelo nome"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="mt-5 sm:max-w-md"
          />
          {found.length === 0 ? (
            <p className="mt-6 rounded-3xl bg-cream p-5 leading-[1.4] text-muted">
              Nenhuma lista com “{deferredQuery.trim()}”.
            </p>
          ) : null}
          <ListGroup
            id="lists-mine"
            title="Minhas listas"
            lists={mine}
            onRename={editing.startRename}
            onDelete={editing.startDelete}
          />
          <ListGroup
            id="lists-shared"
            title="Compartilhadas comigo"
            lists={shared}
            onRename={editing.startRename}
            onDelete={editing.startDelete}
          />
        </>
      ) : null}
      {editing.dialogs}
    </div>
  );
}

function ListGroup({
  id,
  title,
  lists,
  onRename,
  onDelete,
}: {
  id: string;
  title: string;
  lists: WishList[];
  onRename: (list: WishList) => void;
  onDelete: (list: WishList) => void;
}) {
  if (lists.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="font-display text-2xl font-semibold">
        {title}
      </h2>
      <ListGrid lists={lists} className="mt-4" onRename={onRename} onDelete={onDelete} />
    </section>
  );
}
