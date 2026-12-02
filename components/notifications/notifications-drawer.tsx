"use client";

import { CheckCheck, X } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { FeedbackLine } from "@/components/notifications/feedback-line";
import { NotificationItem } from "@/components/notifications/notification-item";
import {
  NotificationsEmpty,
  NotificationsError,
  NotificationsSkeleton,
} from "@/components/notifications/notification-states";
import {
  useNotificationActions,
  useNotifications,
} from "@/components/notifications/use-notifications";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { ModalScroll } from "@/components/ui/modal";
import { filterByTab, type AppNotification } from "@/lib/notifications";

/** How many of the newest notifications the panel lists; the page has the rest. */
const RECENT = 10;

/** The quick view of the bell: the newest notifications, with the actions that fit in a panel. */
export function NotificationsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const query = useNotifications("active", open);
  const { read, readAll, remove, restore, feedback, clearFeedback, busy } =
    useNotificationActions();
  const { mutate: readOne } = read;
  const { mutate: removeOne } = remove;
  const { mutate: restoreOne } = restore;
  const { mutate: readEvery } = readAll;

  const state = query.data;
  const items = useMemo(() => filterByTab(state?.items ?? [], "all").slice(0, RECENT), [state]);
  const unread = state?.unread ?? 0;

  function close() {
    clearFeedback();
    onClose();
  }

  const actions = useMemo(
    () => ({
      onRead: (notification: AppNotification) => readOne(notification.id),
      onDelete: (notification: AppNotification) => removeOne(notification.id),
      onRestore: () => {},
      onPurge: () => {},
      onOpenList: () => {
        clearFeedback();
        onClose();
      },
    }),
    [readOne, removeOne, clearFeedback, onClose],
  );

  return (
    <Drawer open={open} title="Avisos" onClose={close}>
      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2 className="min-w-0 flex-1 font-display text-2xl font-semibold">Avisos</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label="Fechar avisos"
          title="Fechar"
          onClick={close}
        >
          <X />
        </Button>
      </header>
      {unread > 0 ? (
        <div className="flex items-center justify-between gap-3 px-4 pt-3 text-sm">
          <span className="text-muted">
            {unread === 1 ? "1 aviso por ler" : `${unread} avisos por ler`}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => readEvery()}
          >
            <CheckCheck />
            Marcar todas como lidas
          </Button>
        </div>
      ) : null}
      <FeedbackLine
        feedback={feedback}
        busy={busy}
        onUndo={(id) => restoreOne(id)}
        className="mx-4 mt-3"
      />
      <ModalScroll className="px-2 py-2">
        {query.isPending ? (
          <NotificationsSkeleton />
        ) : query.isError ? (
          <NotificationsError className="px-2 py-2" onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <NotificationsEmpty tab="all" />
        ) : (
          <ul className="grid gap-1">
            {items.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                busy={busy}
                actions={actions}
              />
            ))}
          </ul>
        )}
      </ModalScroll>
      <footer className="border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Button asChild variant="outline" className="w-full">
          <Link href="/notificacoes" onClick={close}>
            Ver todos os avisos
          </Link>
        </Button>
      </footer>
    </Drawer>
  );
}
