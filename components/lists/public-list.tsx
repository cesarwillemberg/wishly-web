"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import { ItemTitle } from "@/components/lists/item-title";
import { PendingName, PendingPhoto, PendingPrice } from "@/components/lists/pending-item";
import { PublicListSkeleton } from "@/components/lists/skeletons";
import { rise, tint, useOnChange } from "@/components/motion/feedback";
import { Button } from "@/components/ui/button";
import { buildGroups } from "@/lib/arrange";
import type { PublicShareItem, PublicShareSnapshot } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import { pendingParts } from "@/lib/pending-item";
import { claimsToDrop, readClaims, removeClaim, writeClaim } from "@/lib/public-claims";
import {
  clearPublicReservation,
  fetchPublicList,
  PublicApiError,
  publicItemImageSrc,
  reservePublicItem,
} from "@/lib/public-client-api";

type Notice = { kind: "success" | "error"; text: string };

function reserveErrorMessage(error: unknown): string {
  if (error instanceof PublicApiError) {
    if (error.status === 409) return "Alguém já marcou esse item. A lista foi atualizada.";
    if (error.status === 403) return "As reservas estão desligadas nesta lista.";
    if (error.status === 404) return "Esse link não está mais disponível.";
  }
  return "Não foi possível reservar agora. Tente novamente.";
}

function clearErrorMessage(error: unknown): string {
  if (error instanceof PublicApiError && (error.status === 403 || error.status === 404)) {
    return "Não foi possível desfazer: essa reserva não é mais deste navegador. A lista foi atualizada.";
  }
  return "Não foi possível desfazer agora. Tente novamente.";
}

/** Categories in tree order, skipping the ones with no item in them or in their subcategories. */
function groupItems(snapshot: PublicShareSnapshot) {
  const groups = buildGroups(snapshot.categories, snapshot.items).filter(
    (group) => group.allItems.length > 0,
  );
  const hasCategories = groups.some((group) => group.id != null);
  return groups.map((group) => ({
    id: group.id ?? "sem-categoria",
    name: group.id == null ? (hasCategories ? "Outros" : "") : group.name,
    depth: group.depth,
    items: group.items,
  }));
}

function PublicItemCard({
  shareToken,
  item,
  busy,
  onReserve,
  onClear,
  canClear,
  priority,
}: {
  shareToken: string;
  item: PublicShareItem;
  busy: boolean;
  onReserve: () => void;
  onClear: () => void;
  canClear: boolean;
  priority: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(item.imageUrl) && !imageFailed;
  const waiting = pendingParts(item);
  const price = item.price == null ? "Preço indisponível" : formatMoney(item.price, item.currency);
  const footerState = item.purchased
    ? "bought"
    : item.reservedByMe
      ? "mine"
      : item.reserved
        ? "taken"
        : "free";
  // The gift's new state rises into place after reserving, undoing or someone else's change.
  const footer = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  useOnChange(footerState, () => rise(footer.current));
  useOnChange(item.purchased, () => tint(photo.current, item.purchased));

  return (
    <article
      aria-busy={waiting.pending || undefined}
      className={`flex h-full min-h-min flex-col rounded-3xl bg-cream ${item.purchased ? "opacity-80" : ""}`}
    >
      <div className="relative aspect-[155/100] shrink-0 overflow-hidden rounded-t-3xl bg-surface">
        {showImage ? (
          <Image
            ref={photo}
            src={publicItemImageSrc(shareToken, item.id)}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className={`object-contain p-3 ${item.purchased ? "opacity-45 grayscale" : ""}`}
            unoptimized
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : waiting.pending ? (
          <PendingPhoto />
        ) : (
          <div className="grid h-full place-items-center px-4 text-center text-sm text-muted">
            Sem foto
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <h3 className="h-[2.5em] overflow-hidden font-display text-xl leading-[1.25] font-semibold">
          {waiting.name ? (
            <PendingName name={item.name} />
          ) : (
            <ItemTitle name={item.name} href={item.buyUrl} itemId={item.id} source="public" />
          )}
        </h3>
        {waiting.price ? (
          <PendingPrice className="mt-2" />
        ) : (
          <p
            className={`mt-2 font-display text-2xl ${item.purchased ? "text-muted line-through" : "text-forest"}`}
          >
            {price}
          </p>
        )}
        <div ref={footer} data-motion="gift-state" className="mt-auto pt-3">
          {item.purchased ? (
            <p className="inline-flex h-10 items-center rounded-full bg-line/40 px-3 text-sm font-bold text-muted">
              Já comprado
            </p>
          ) : item.reservedByMe ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-10 items-center rounded-full bg-forest px-3 text-sm font-bold text-white">
                Você reservou
              </span>
              {canClear ? (
                <Button variant="outline" size="sm" disabled={busy} onClick={onClear}>
                  Desfazer reserva
                </Button>
              ) : null}
            </div>
          ) : item.reserved ? (
            <p className="inline-flex h-10 items-center rounded-full bg-line/40 px-3 text-sm font-bold text-muted">
              Já reservado
            </p>
          ) : (
            <Button className="w-full" size="sm" disabled={busy} onClick={onReserve}>
              Eu vou dar esse
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function PublicList({ shareToken }: { shareToken: string }) {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => ["public-list", shareToken] as const, [shareToken]);
  const [claims, setClaims] = useState<Record<string, string> | null>(null);
  const claimsRef = useRef<Record<string, string>>({});
  const [busyItem, setBusyItem] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const applyClaims = useCallback((next: Record<string, string>) => {
    claimsRef.current = next;
    setClaims(next);
  }, []);

  useEffect(() => {
    // localStorage only exists in the browser, so the claims load after hydration.
    applyClaims(readClaims(window.localStorage, shareToken));
  }, [applyClaims, shareToken]);

  const list = useQuery({
    queryKey,
    queryFn: () => fetchPublicList(shareToken, claimsRef.current),
    enabled: claims !== null,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (!list.data) return;
    const stale = claimsToDrop(claimsRef.current, list.data.items);
    if (stale.length === 0) return;
    const next = { ...claimsRef.current };
    for (const itemId of stale) {
      removeClaim(window.localStorage, shareToken, itemId);
      delete next[itemId];
    }
    applyClaims(next);
  }, [applyClaims, list.data, shareToken]);

  async function reserve(item: PublicShareItem) {
    setBusyItem(item.id);
    setNotice(null);
    try {
      const claim = await reservePublicItem(shareToken, item.id);
      writeClaim(window.localStorage, shareToken, item.id, claim);
      applyClaims({ ...claimsRef.current, [item.id]: claim });
      await queryClient.invalidateQueries({ queryKey });
      setNotice({ kind: "success", text: `Você reservou “${item.name}”.` });
    } catch (error) {
      setNotice({ kind: "error", text: reserveErrorMessage(error) });
      if (error instanceof PublicApiError && error.status !== 404) {
        await queryClient.invalidateQueries({ queryKey });
      }
    } finally {
      setBusyItem(null);
    }
  }

  async function clear(item: PublicShareItem) {
    const claim = claimsRef.current[item.id];
    if (!claim) return;
    setBusyItem(item.id);
    setNotice(null);
    try {
      await clearPublicReservation(shareToken, item.id, claim);
      removeClaim(window.localStorage, shareToken, item.id);
      const { [item.id]: _removed, ...rest } = claimsRef.current;
      void _removed;
      applyClaims(rest);
      await queryClient.invalidateQueries({ queryKey });
      setNotice({ kind: "success", text: `Reserva de “${item.name}” desfeita.` });
    } catch (error) {
      setNotice({ kind: "error", text: clearErrorMessage(error) });
      if (error instanceof PublicApiError && (error.status === 403 || error.status === 404)) {
        // The server confirmed this browser no longer owns the reservation.
        removeClaim(window.localStorage, shareToken, item.id);
        const { [item.id]: _removed, ...rest } = claimsRef.current;
        void _removed;
        applyClaims(rest);
        await queryClient.invalidateQueries({ queryKey });
      }
    } finally {
      setBusyItem(null);
    }
  }

  const sections = list.data ? groupItems(list.data) : [];
  const firstFilled = sections.findIndex((section) => section.items.length > 0);
  const unavailable = list.error instanceof PublicApiError && list.error.status === 404;

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="bg-brand px-6 pt-[env(safe-area-inset-top)] ps-[max(1.5rem,env(safe-area-inset-left))] pe-[max(1.5rem,env(safe-area-inset-right))]">
        <div className="flex h-16 items-center justify-between">
          <Link
            href="/"
            className="font-display text-[32px] leading-none font-semibold text-brand-cream italic"
          >
            Wishly
          </Link>
          <Link href="/entrar" className="text-sm font-semibold text-brand-cream">
            Entrar
          </Link>
        </div>
      </header>
      <main className="flex-1 px-6 py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-5xl">
          {claims === null || list.isPending ? (
            <PublicListSkeleton />
          ) : list.isError ? (
            <section className="rounded-3xl bg-cream p-5" aria-labelledby="public-error-title">
              <h1 id="public-error-title" className="font-display text-2xl font-semibold">
                {unavailable
                  ? "Esse link não está mais disponível"
                  : "Não foi possível abrir a lista"}
              </h1>
              <p className="mt-2 text-muted" role="alert">
                {unavailable
                  ? "O link foi desativado ou trocado. Peça um link novo a quem compartilhou."
                  : "Tente novamente em instantes."}
              </p>
              {unavailable ? null : (
                <Button className="mt-4" variant="outline" onClick={() => void list.refetch()}>
                  Tentar de novo
                </Button>
              )}
            </section>
          ) : (
            <>
              <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">
                Lista compartilhada
              </p>
              <h1 className="mt-1 break-words font-display text-[32px] leading-[1.05] font-semibold">
                {list.data.listName}
              </h1>
              <p className="mt-3 min-h-6 text-sm" role="status" aria-live="polite">
                {notice ? (
                  <span className={notice.kind === "error" ? "text-danger" : "text-forest"}>
                    {notice.text}
                  </span>
                ) : null}
              </p>
              {list.data.items.length === 0 ? (
                <p className="mt-4 rounded-3xl bg-cream p-5 text-muted">
                  Esta lista ainda não tem itens.
                </p>
              ) : (
                sections.map((section, sectionIndex) => (
                  <section
                    key={section.id}
                    data-depth={section.depth}
                    style={{ "--depth": section.depth } as CSSProperties}
                    className={
                      section.depth > 0
                        ? "mt-5 ml-[calc(var(--depth)*0.75rem)] border-l-2 border-line pl-3 sm:ml-[calc(var(--depth)*1.5rem)] sm:pl-4"
                        : "mt-6"
                    }
                    aria-label={section.name || "Itens"}
                  >
                    {section.name ? (
                      <h2
                        className={
                          section.depth > 0
                            ? "mb-3 font-display text-lg font-semibold"
                            : "mb-3 font-display text-xl font-semibold"
                        }
                      >
                        {section.name}
                      </h2>
                    ) : null}
                    {section.items.length === 0 ? null : (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {section.items.map((item, index) => (
                          <PublicItemCard
                            key={item.id}
                            shareToken={shareToken}
                            item={item}
                            busy={busyItem === item.id}
                            canClear={Boolean(claims[item.id])}
                            priority={sectionIndex === firstFilled && index < 2}
                            onReserve={() => void reserve(item)}
                            onClear={() => void clear(item)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                ))
              )}
              <p className="mt-8 text-center text-xs leading-[1.5] text-muted">
                Alguns links podem gerar comissão para o Wishly, sem custo para você.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
