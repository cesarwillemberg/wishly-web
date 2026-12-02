"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Modal } from "@/components/ui/modal";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { fetchNotifications, markNotificationsRead } from "@/lib/client-api";
import { badgeText, markAllRead, type NotificationsState } from "@/lib/notifications";

const KEY = ["notifications"] as const;
const SHOWN = 20;

function formatWhen(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

/** Price-drop alerts. `tone` picks the colors for the brand header or the paper header. */
export function NotificationsBell({ tone }: { tone: "brand" | "paper" }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const notifications = useQuery({
    queryKey: KEY,
    queryFn: fetchNotifications,
    refetchInterval: 120_000,
    retry: 0,
  });
  const read = useMutation({
    mutationFn: markNotificationsRead,
    onSuccess: () =>
      queryClient.setQueryData<NotificationsState>(KEY, (current) =>
        current ? markAllRead(current) : current,
      ),
  });

  const state = notifications.data;
  const badge = badgeText(state?.unread ?? 0);

  function close() {
    setOpen(false);
    if (state && state.unread > 0) read.mutate();
  }

  return (
    <>
      <button
        type="button"
        aria-label={badge ? `Avisos, ${state?.unread} sem ler` : "Avisos"}
        title="Avisos"
        onClick={() => setOpen(true)}
        className={
          tone === "brand"
            ? "relative grid size-12 shrink-0 cursor-pointer place-items-center rounded-lg text-brand-cream outline-none hover:bg-white/10 focus-visible:ring-[1.4px] focus-visible:ring-accent"
            : "relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-control bg-cream text-ink outline-none hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent"
        }
      >
        <Bell className="size-5" />
        {badge ? (
          <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] leading-4 font-bold text-on-accent">
            {badge}
          </span>
        ) : null}
      </button>
      <Modal open={open} title="Avisos" onClose={close}>
        <h2 className="font-display text-2xl font-semibold">Avisos</h2>
        {notifications.isPending ? (
          <LoadingRegion label="Carregando os avisos" className="mt-4 divide-y divide-line">
            {[0, 1, 2].map((row) => (
              <div key={row} className="py-3">
                <Skeleton className="h-5 w-3/4 rounded" />
                <Skeleton className="mt-2 h-4 w-full rounded" />
                <Skeleton className="mt-2 h-3 w-1/3 rounded" />
              </div>
            ))}
          </LoadingRegion>
        ) : notifications.isError ? (
          <LoadError
            className="mt-4"
            message="Não foi possível carregar os avisos agora."
            onRetry={() => void notifications.refetch()}
            variant="outline"
            size="sm"
          />
        ) : !state || state.items.length === 0 ? (
          <p className="mt-4 text-muted">Nenhuma queda de preço por aqui.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {state.items.slice(0, SHOWN).map((item) => (
              <li key={item.id} className="py-3">
                <p className="flex items-center gap-2 font-semibold">
                  {!item.read ? (
                    <span aria-label="Novo" className="size-2 shrink-0 rounded-full bg-accent" />
                  ) : null}
                  <span className="min-w-0">{item.title}</span>
                </p>
                {item.body ? <p className="mt-1 text-sm text-muted">{item.body}</p> : null}
                <p className="mt-1 flex items-center gap-3 text-xs text-muted">
                  <span>{formatWhen(item.createdAt)}</span>
                  {item.listId ? (
                    <Link
                      href={`/list/${item.listId}`}
                      className="font-semibold text-accent"
                      onClick={close}
                    >
                      Abrir lista
                    </Link>
                  ) : null}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex justify-end">
          <Button variant="outline" onClick={close}>
            Fechar
          </Button>
        </div>
      </Modal>
    </>
  );
}
