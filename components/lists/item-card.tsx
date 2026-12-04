"use client";

import { Gift, LineChart, MoreVertical } from "lucide-react";
import Image from "next/image";
import { memo, useRef, useState, type CSSProperties, type HTMLAttributes, type Ref } from "react";

import { Avatar } from "@/components/avatar";
import { useSessionUser } from "@/components/app-shell";
import { preloadPriceHistory } from "@/components/lists/lazy-dialogs";
import { ItemTitle } from "@/components/lists/item-title";
import { PendingName, PendingPhoto, PendingPrice } from "@/components/lists/pending-item";
import { pop, rise, tint, useOnChange } from "@/components/motion/feedback";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import type { WishItem } from "@/lib/domain";
import { avatarSrc } from "@/lib/account";
import { formatMoney } from "@/lib/money";
import { pendingParts } from "@/lib/pending-item";
import { reservationActions, reservationText } from "@/lib/reservation";
import { conciseScrapeMessage, offerScrapeRetry } from "@/lib/scrape";
import { itemImageSrc } from "@/lib/client-api";

function priorityLabel(priority: string) {
  if (priority === "muito") return "Quero muito";
  if (priority === "talvez") return "Talvez";
  return "Quero";
}

function priorityClass(priority: string) {
  if (priority === "muito") return "bg-accent/15 text-accent";
  if (priority === "talvez") return "bg-line/40 text-muted";
  return "bg-forest/15 text-forest";
}

/** What dnd-kit hands a sortable card. Cards that cannot be dragged get none of it. */
export const CARD_GRID =
  "grid auto-rows-auto grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] items-stretch gap-4";

export type CardFrame = {
  ref: Ref<HTMLElement>;
  style: CSSProperties;
  dragging: boolean;
  /** Spread on the image area: the drag starts there, so the title link keeps working. */
  handle: HTMLAttributes<HTMLElement>;
};

export type ItemCardProps = {
  item: WishItem;
  canEdit: boolean;
  draggingEnabled: boolean;
  busy: boolean;
  priority?: boolean;
  onEdit: (item: WishItem) => void;
  onDelete: (item: WishItem) => void;
  onRefresh: (item: WishItem) => void;
  onTogglePurchased: (item: WishItem) => void;
  onReserve: (item: WishItem) => void;
  onUnreserve: (item: WishItem) => void;
  onHistory: (item: WishItem) => void;
};

/**
 * The handlers receive the item, so the parent can pass the same function to every card. With
 * `memo`, typing in the search box or marking one item busy re-renders only the cards that changed.
 * This one is for cards that are not draggable; the sortable wrapper lives in its own file so the
 * drag-and-drop code is only downloaded by people who can reorder.
 */
export const ItemCard = memo(function ItemCard(props: ItemCardProps) {
  return <ItemCardView {...props} />;
});

export function ItemCardView({
  frame,
  item,
  canEdit,
  draggingEnabled,
  busy,
  priority = false,
  onEdit: editItem,
  onDelete: deleteItem,
  onRefresh: refreshItem,
  onTogglePurchased: togglePurchased,
  onReserve: reserveItem,
  onUnreserve: unreserveItem,
  onHistory: showHistory,
}: ItemCardProps & { frame?: CardFrame }) {
  const onEdit = () => editItem(item);
  const onDelete = () => deleteItem(item);
  const onRefresh = () => refreshItem(item);
  const onTogglePurchased = () => togglePurchased(item);
  const onReserve = () => reserveItem(item);
  const onUnreserve = () => unreserveItem(item);
  const onHistory = () => showHistory(item);
  const me = useSessionUser();
  const [imageFailed, setImageFailed] = useState(false);
  const waiting = pendingParts(item);
  const price = item.price == null ? "Preço indisponível" : formatMoney(item.price, item.currency);
  const details = [
    item.color,
    item.sizeLabel,
    item.voltage,
    item.quantity != null ? `×${item.quantity}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const retry = canEdit && offerScrapeRetry(item.status, item.message);
  const reservation = reservationActions({
    canEdit,
    reserved: item.reserved,
    reservedByMe: item.reservedByMe,
  });
  const reservedText = reservationText(item);
  const showImage = Boolean(item.imageUrl) && !imageFailed;
  const waitingPhoto = waiting.pending && !showImage;

  // Feedback when the state changes here or arrives from someone else, never on first render.
  const buyButton = useRef<HTMLButtonElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const reservedLine = useRef<HTMLParagraphElement>(null);
  useOnChange(item.purchased, () => {
    pop(buyButton.current);
    tint(photo.current, item.purchased);
  });
  useOnChange(Boolean(reservedText), (before) => {
    if (!before) rise(reservedLine.current);
  });

  return (
    <article
      ref={frame?.ref}
      style={frame?.style}
      aria-busy={waiting.pending || undefined}
      className={`flex h-full min-h-min flex-col rounded-3xl bg-cream ${frame?.dragging ? "opacity-70" : ""} ${item.purchased ? "opacity-80" : ""}`}
    >
      <div
        className={`relative shrink-0 overflow-hidden rounded-t-3xl bg-surface ${showImage || waitingPhoto ? "aspect-[155/100]" : "h-24"}`}
        {...(draggingEnabled ? frame?.handle : {})}
      >
        {showImage ? (
          <Image
            ref={photo}
            src={itemImageSrc(item)}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 320px"
            className={`object-contain p-3 ${item.purchased ? "opacity-45 grayscale" : ""}`}
            draggable={false}
            unoptimized
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : waitingPhoto ? (
          <PendingPhoto />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-4 text-center text-sm text-muted">
            <Gift className="size-6" aria-hidden />
            <span className="max-w-full truncate">{item.store || "Sem foto"}</span>
          </div>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col p-4">
        <h3 className="h-[2.5em] overflow-hidden font-display text-xl leading-[1.25] font-semibold">
          {waiting.name ? (
            <PendingName name={item.name} />
          ) : (
            <ItemTitle name={item.name} href={item.buyUrl} itemId={item.id} source="member" />
          )}
        </h3>
        {item.store ? (
          <p className="mt-1 truncate text-sm text-muted">{item.store}</p>
        ) : (
          <p className="mt-1 h-5" />
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          {waiting.price ? (
            <PendingPrice />
          ) : (
            <p
              className={`font-display text-2xl ${item.purchased ? "text-muted line-through" : "text-forest"}`}
            >
              {price}
            </p>
          )}
          <span
            className={`inline-flex rounded-full px-2 py-1 text-xs font-bold ${priorityClass(item.priority)}`}
          >
            {priorityLabel(item.priority)}
          </span>
        </div>
        {reservedText ? (
          <p
            ref={reservedLine}
            className="mt-2 flex items-center gap-2 text-sm font-semibold text-forest"
          >
            {item.reservedById || item.reservedByMe ? (
              <Avatar
                name={item.reservedByMe ? me.name : (item.reservedLabel ?? "")}
                size={20}
                src={
                  item.reservedByMe && !item.reservedById
                    ? avatarSrc(me)
                    : item.reservedById
                      ? avatarSrc({
                          id: item.reservedById,
                          hasAvatar: item.reservedByHasAvatar,
                          avatarAt: item.reservedByAvatarAt,
                        })
                      : null
                }
              />
            ) : null}
            <span className="min-w-0 truncate">{reservedText}</span>
          </p>
        ) : null}
        {item.addedByLabel ? (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted">
            {item.addedById ? (
              <Avatar
                name={item.addedByLabel}
                size={20}
                src={avatarSrc({
                  id: item.addedById,
                  hasAvatar: item.addedByHasAvatar,
                  avatarAt: item.addedByAvatarAt,
                })}
              />
            ) : null}
            <span className="min-w-0 truncate">adicionado por {item.addedByLabel}</span>
          </p>
        ) : null}
        {details ? <p className="mt-2 text-sm text-muted">{details}</p> : null}
        {item.note ? (
          <p className="mt-2 line-clamp-2 max-h-[2.8em] overflow-hidden text-sm leading-[1.4] text-ink">
            {item.note}
          </p>
        ) : null}
        {item.message && item.status !== "ok" && !waiting.pending ? (
          <p className="mt-2 text-sm leading-[1.4] text-danger">
            {conciseScrapeMessage(item.message)}
          </p>
        ) : null}
        <div className="mt-auto flex shrink-0 items-center gap-2 pt-3">
          {canEdit ? (
            <button
              ref={buyButton}
              data-motion="buy"
              type="button"
              disabled={busy}
              onClick={onTogglePurchased}
              className={
                item.purchased
                  ? "inline-flex h-10 items-center rounded-full bg-forest px-3 text-sm font-bold text-white disabled:opacity-55"
                  : "inline-flex h-10 items-center rounded-full border border-control px-3 text-sm font-bold text-ink disabled:opacity-55"
              }
            >
              {item.purchased ? "Comprado" : "Comprar"}
            </button>
          ) : null}
          {reservation.canReserve ? (
            <button
              type="button"
              disabled={busy}
              onClick={onReserve}
              className="inline-flex h-10 items-center rounded-full bg-accent px-3 text-sm font-bold text-on-accent disabled:opacity-55"
            >
              Eu vou dar esse
            </button>
          ) : null}
          {reservation.canRelease && !canEdit ? (
            <button
              type="button"
              disabled={busy}
              onClick={onUnreserve}
              className="inline-flex h-10 items-center rounded-full border border-control px-3 text-sm font-bold text-ink disabled:opacity-55"
            >
              Desmarcar
            </button>
          ) : null}
          {item.price != null ? (
            <button
              type="button"
              onClick={onHistory}
              onPointerEnter={preloadPriceHistory}
              onFocus={preloadPriceHistory}
              aria-label={`Histórico de preço de ${item.name}`}
              title="Histórico de preço"
              className="grid size-10 place-items-center rounded-lg text-muted hover:text-ink"
            >
              <LineChart className="size-5" />
            </button>
          ) : null}
          {retry ? (
            <button
              type="button"
              className="text-sm font-bold text-accent disabled:opacity-55"
              disabled={busy}
              onClick={onRefresh}
            >
              Tentar de novo
            </button>
          ) : null}
          {canEdit ? (
            <Menu>
              <MenuTrigger
                aria-label="Ações"
                className="ml-auto grid size-10 place-items-center rounded-lg text-ink"
              >
                <MoreVertical className="size-5" />
              </MenuTrigger>
              <MenuContent>
                <MenuItem onSelect={onEdit}>Editar</MenuItem>
                <MenuItem onSelect={onRefresh}>Atualizar da loja</MenuItem>
                {reservation.canRelease ? (
                  <MenuItem onSelect={onUnreserve}>Liberar reserva</MenuItem>
                ) : null}
                <MenuItem onSelect={onDelete}>Excluir</MenuItem>
              </MenuContent>
            </Menu>
          ) : null}
        </div>
      </div>
    </article>
  );
}
