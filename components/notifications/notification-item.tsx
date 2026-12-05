"use client";

import { Bell, Check, RotateCcw, Trash2, TrendingDown, XCircle } from "lucide-react";
import Link from "next/link";
import { memo } from "react";

import { Button } from "@/components/ui/button";
import { formatWhen, type AppNotification } from "@/lib/notifications";
import { cn } from "@/lib/utils";

export type NotificationItemActions = {
  onRead: (notification: AppNotification) => void;
  onDelete: (notification: AppNotification) => void;
  onRestore: (notification: AppNotification) => void;
  onPurge: (notification: AppNotification) => void;
  /** Called when the person follows the link to the list. */
  onOpenList?: () => void;
};

const iconButton = "size-10 shrink-0";

/**
 * One notification. Shown ones can be marked as read and deleted; in the trash they can be restored or
 * removed for good. The handlers receive the notification and keep their identity, so a list of rows
 * does not render again for each key press elsewhere.
 */
export const NotificationItem = memo(function NotificationItem({
  notification,
  trash = false,
  busy,
  actions,
}: {
  notification: AppNotification;
  trash?: boolean;
  busy: boolean;
  actions: NotificationItemActions;
}) {
  const unread = !trash && !notification.read;
  const Icon = notification.kind === "price_drop" ? TrendingDown : Bell;
  const label = notification.title || "Aviso";
  return (
    <li
      data-unread={unread || undefined}
      className={cn(
        "flex items-start gap-3 rounded-2xl p-3",
        unread ? "bg-accent/6" : "bg-transparent",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
          unread ? "bg-accent text-on-accent" : "bg-chip text-accent",
        )}
      >
        <Icon className="size-[18px]" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "flex items-center gap-2 break-words",
            unread ? "font-semibold" : "font-medium",
          )}
        >
          <span className="min-w-0">{label}</span>
          {unread ? <span className="sr-only">(não lida)</span> : null}
        </p>
        {notification.body ? (
          <p className="mt-1 text-sm break-words text-muted">{notification.body}</p>
        ) : null}
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <time dateTime={notification.createdAt}>{formatWhen(notification.createdAt)}</time>
          {trash && notification.deletedAt ? (
            <span>Excluído em {formatWhen(notification.deletedAt)}</span>
          ) : null}
          {notification.listId && !trash ? (
            <Link
              href={`/list/${notification.listId}`}
              className="font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent"
              onClick={actions.onOpenList}
            >
              Abrir lista
            </Link>
          ) : null}
          {notification.eventId && !trash ? (
            <Link
              href={`/eventos/${encodeURIComponent(notification.eventId)}`}
              className="font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent"
              onClick={actions.onOpenList}
            >
              Abrir evento
            </Link>
          ) : null}
        </p>
      </div>
      <div className="-me-1 flex shrink-0 items-center">
        {trash ? (
          <>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={iconButton}
              disabled={busy}
              title="Restaurar"
              aria-label={`Restaurar: ${label}`}
              onClick={() => actions.onRestore(notification)}
            >
              <RotateCcw />
            </Button>
            <Button
              type="button"
              variant="danger"
              size="icon"
              className={iconButton}
              disabled={busy}
              title="Excluir definitivamente"
              aria-label={`Excluir definitivamente: ${label}`}
              onClick={() => actions.onPurge(notification)}
            >
              <XCircle />
            </Button>
          </>
        ) : (
          <>
            {unread ? (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={iconButton}
                disabled={busy}
                title="Marcar como lida"
                aria-label={`Marcar como lida: ${label}`}
                onClick={() => actions.onRead(notification)}
              >
                <Check />
              </Button>
            ) : null}
            <Button
              type="button"
              variant="danger"
              size="icon"
              className={iconButton}
              disabled={busy}
              title="Excluir"
              aria-label={`Excluir: ${label}`}
              onClick={() => actions.onDelete(notification)}
            >
              <Trash2 />
            </Button>
          </>
        )}
      </div>
    </li>
  );
});
