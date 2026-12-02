"use client";

import { CheckCheck } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type KeyboardEvent } from "react";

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
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { filterByTab, type AppNotification, type NotificationTab } from "@/lib/notifications";
import { cn } from "@/lib/utils";

const TABS: { id: NotificationTab; label: string }[] = [
  { id: "all", label: "Todas" },
  { id: "unread", label: "Não lidas" },
  { id: "read", label: "Lidas" },
  { id: "trash", label: "Lixeira" },
];

/** The most the API sends per list; a note tells the person when there may be older ones. */
const PAGE_SIZE = 100;

/** All the ways to manage notifications: browse by tab, read, delete, restore and remove for good. */
export function NotificationsPage() {
  const [tab, setTab] = useState<NotificationTab>("all");
  const [purging, setPurging] = useState<AppNotification | null>(null);
  const inTrash = tab === "trash";

  const active = useNotifications("active");
  const trash = useNotifications("trash", inTrash);
  const query = inTrash ? trash : active;
  const { read, readAll, remove, restore, purge, feedback, clearFeedback, busy } =
    useNotificationActions();
  const { mutate: readOne } = read;
  const { mutate: removeOne } = remove;
  const { mutate: restoreOne } = restore;

  const unread = active.data?.unread ?? 0;
  const trashCount = (inTrash ? trash.data?.trashCount : active.data?.trashCount) ?? 0;
  const items = useMemo(() => filterByTab(query.data?.items ?? [], tab), [query.data, tab]);
  const mayHaveMore = (query.data?.items.length ?? 0) >= PAGE_SIZE;

  const actions = useMemo(
    () => ({
      onRead: (notification: AppNotification) => readOne(notification.id),
      onDelete: (notification: AppNotification) => removeOne(notification.id),
      onRestore: (notification: AppNotification) => restoreOne(notification.id),
      onPurge: (notification: AppNotification) => setPurging(notification),
    }),
    [readOne, removeOne, restoreOne],
  );

  function select(next: NotificationTab) {
    clearFeedback();
    setTab(next);
  }

  function onTabKey(event: KeyboardEvent<HTMLElement>, index: number) {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = TABS[(index + step + TABS.length) % TABS.length]!;
    select(next.id);
    document.getElementById(`notifications-tab-${next.id}`)?.focus();
  }

  function confirmPurge() {
    if (!purging) return;
    purge.mutate(purging.id, { onSuccess: () => setPurging(null) });
  }

  const counts: Partial<Record<NotificationTab, number>> = { unread, trash: trashCount };

  return (
    <section className="mx-auto w-full max-w-[720px] pb-8" aria-labelledby="notifications-title">
      <Link href="/" className="text-sm font-semibold text-muted">
        Suas listas
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1
          id="notifications-title"
          className="font-display text-[32px] leading-[1.05] font-semibold"
        >
          Avisos
        </h1>
        {!inTrash ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || unread === 0}
            onClick={() => {
              readAll.mutate();
            }}
          >
            <CheckCheck />
            Marcar todas como lidas
          </Button>
        ) : null}
      </div>

      <div
        role="tablist"
        aria-label="Filtrar avisos"
        className="mt-5 flex gap-1 overflow-x-auto rounded-2xl bg-cream p-1"
      >
        {TABS.map((entry, index) => {
          const selected = entry.id === tab;
          const count = counts[entry.id] ?? 0;
          return (
            <button
              key={entry.id}
              id={`notifications-tab-${entry.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="notifications-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => select(entry.id)}
              onKeyDown={(event) => onTabKey(event, index)}
              className={cn(
                "inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent",
                selected ? "bg-accent text-on-accent" : "text-ink hover:bg-accent/6",
              )}
            >
              {entry.label}
              {count > 0 ? (
                <span
                  className={cn(
                    "grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] leading-none font-bold",
                    selected ? "bg-on-accent text-accent" : "bg-chip text-accent",
                  )}
                >
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <FeedbackLine
        feedback={feedback}
        busy={busy}
        onUndo={(id) => restoreOne(id)}
        className="mt-4"
      />

      <div
        id="notifications-panel"
        role="tabpanel"
        aria-labelledby={`notifications-tab-${tab}`}
        className="mt-4 rounded-3xl bg-cream p-2 sm:p-3"
      >
        {query.isPending ? (
          <NotificationsSkeleton />
        ) : query.isError ? (
          <NotificationsError className="p-3" onRetry={() => void query.refetch()} />
        ) : items.length === 0 ? (
          <NotificationsEmpty tab={tab} />
        ) : (
          <ul className="grid gap-1">
            {items.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                trash={inTrash}
                busy={busy}
                actions={actions}
              />
            ))}
          </ul>
        )}
        {mayHaveMore ? (
          <p className="px-3 pt-3 text-xs text-muted">
            Mostrando os {PAGE_SIZE} avisos mais recentes.
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={purging != null}
        title="Excluir de vez?"
        description={`“${purging?.title || "Este aviso"}” será removido para sempre e não poderá ser restaurado.`}
        confirmLabel="Excluir definitivamente"
        busy={purge.isPending}
        error={feedback?.kind === "error" ? feedback.text : null}
        onConfirm={confirmPurge}
        onCancel={() => {
          clearFeedback();
          setPurging(null);
        }}
      />
    </section>
  );
}
