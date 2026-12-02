"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { ItemForm } from "@/components/lists/item-form";
import { FormFieldsSkeleton, ShareCardSkeleton } from "@/components/lists/skeletons";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { fetchLists, fetchSnapshot } from "@/lib/client-api";
import { canEditRole } from "@/lib/domain";
import { shareBookmarklet } from "@/lib/share";

const noSubscription = () => () => {};
const currentOrigin = () => window.location.origin;
const serverOrigin = () => "";

export function ShareIn({ url, title }: { url: string; title: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists });
  const [chosen, setChosen] = useState<string | null>(null);
  // The site's own address, known only in the browser; empty while rendering on the server.
  const origin = useSyncExternalStore(noSubscription, currentOrigin, serverOrigin);
  const bookmarklet = shareBookmarklet(origin);

  const editable = (lists.data ?? []).filter((list) => canEditRole(list.role));
  const listId = chosen && editable.some((list) => list.id === chosen) ? chosen : editable[0]?.id;
  const snapshot = useQuery({
    queryKey: ["list", listId],
    queryFn: () => fetchSnapshot(listId as string),
    enabled: Boolean(listId),
  });

  let body;
  if (!url) {
    body = (
      <div className="rounded-3xl bg-cream p-5 leading-[1.4] text-muted">
        <p>
          Nenhum link chegou. Compartilhe uma página de produto com o Wishly, ou use o atalho
          abaixo.
        </p>
        <Button type="button" className="mt-4" onClick={() => router.push("/")}>
          Ir para minhas listas
        </Button>
      </div>
    );
  } else if (lists.isPending) {
    body = <ShareCardSkeleton />;
  } else if (lists.isError) {
    body = (
      <div className="rounded-3xl bg-cream p-5 text-muted">
        <p role="alert" className="text-danger">
          Não foi possível carregar suas listas.
        </p>
        <Button type="button" className="mt-4" onClick={() => void lists.refetch()}>
          Tentar de novo
        </Button>
      </div>
    );
  } else if (!listId) {
    body = (
      <div className="rounded-3xl bg-cream p-5 leading-[1.4] text-muted">
        <p>
          Você ainda não tem uma lista onde possa adicionar itens. Crie uma para guardar este link.
        </p>
        <Button type="button" className="mt-4" onClick={() => router.push("/")}>
          Criar uma lista
        </Button>
      </div>
    );
  } else {
    body = (
      <div className="overflow-hidden rounded-3xl bg-cream">
        <div className="px-5 pt-5">
          <label htmlFor="share-list" className="mb-2 block text-sm font-bold text-ink">
            Lista
          </label>
          <select
            id="share-list"
            value={listId}
            onChange={(event) => setChosen(event.target.value)}
            className="h-12 w-full rounded-lg border border-control bg-surface px-4 text-base text-ink outline-none focus-visible:border-accent"
          >
            {editable.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </div>
        {snapshot.isError ? (
          <LoadError
            className="px-5 pt-4"
            message="Não foi possível carregar as categorias desta lista."
            onRetry={() => void snapshot.refetch()}
            variant="outline"
            size="sm"
          />
        ) : null}
        {snapshot.isPending ? (
          <FormFieldsSkeleton label="Carregando a lista" />
        ) : (
          <ItemForm
            key={listId}
            listId={listId}
            item={null}
            categories={snapshot.data?.categories ?? []}
            initialName={title}
            initialUrl={url}
            onCategory={() => void queryClient.invalidateQueries({ queryKey: ["list", listId] })}
            onClose={() => router.push("/")}
            onSaved={() => {
              void queryClient.invalidateQueries({ queryKey: ["list", listId] });
              void queryClient.invalidateQueries({ queryKey: ["lists"] });
              router.push(`/list/${listId}`);
            }}
          />
        )}
      </div>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl">
      <h1 className="font-display text-[32px] leading-[1.05] font-semibold">Adicionar da web</h1>
      <div className="mt-4">{body}</div>
      <details className="mt-6 text-sm text-muted">
        <summary className="cursor-pointer font-bold text-ink">Atalho para o navegador</summary>
        <p className="mt-2 leading-[1.4]">
          No iPhone, o compartilhamento direto não abre o site. Copie o código abaixo, crie um
          favorito com ele como endereço e toque no favorito dentro da página do produto.
        </p>
        <textarea
          readOnly
          rows={4}
          value={bookmarklet}
          aria-label="Código do atalho"
          className="mt-2 w-full rounded-lg border border-control bg-surface p-3 text-xs text-ink"
          onFocus={(event) => event.currentTarget.select()}
        />
        <p className="mt-2">
          <Link href="/" className="font-semibold text-accent">
            Voltar às listas
          </Link>
        </p>
      </details>
    </section>
  );
}
