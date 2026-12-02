"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import {
  deleteNotification,
  fetchNotifications,
  markNotificationRead,
  markNotificationsRead,
  purgeNotification,
  restoreNotification,
} from "@/lib/client-api";
import {
  dropNotification,
  markAllRead,
  markRead,
  type NotificationScope,
  type NotificationsState,
} from "@/lib/notifications";

/**
 * One cache for every screen that shows notifications (the bell, the side panel and the page), so the
 * counter and the lists cannot disagree: `["notifications", "active"]` for what is shown and
 * `["notifications", "trash"]` for the trash. The unread and trash counts always come from the API.
 */
const KEY = ["notifications"] as const;
const FEEDBACK_MS = 8_000;

export function useNotifications(scope: NotificationScope = "active", enabled = true) {
  return useQuery({
    queryKey: [...KEY, scope],
    queryFn: () => fetchNotifications(scope),
    // New alerts arrive from the daily price check; the bell asks again every minute while visible.
    refetchInterval: scope === "active" ? 60_000 : false,
    retry: 0,
    // A count must not go stale: each screen that mounts, and each return to the tab, asks again.
    staleTime: 0,
    enabled,
  });
}

export type NotificationFeedback = {
  kind: "success" | "error";
  text: string;
  /** Set after a delete, so the message can offer to put the notification back. */
  undoId?: string;
};

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** Every action a person can take on a notification, with the message each one leaves behind. */
export function useNotificationActions() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<NotificationFeedback | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  function update(
    scope: NotificationScope,
    change: (state: NotificationsState) => NotificationsState,
  ) {
    queryClient.setQueryData<NotificationsState>([...KEY, scope], (current) =>
      current ? change(current) : current,
    );
  }

  function settled() {
    // The counts and both lists are asked again, so a local guess never outlives the real numbers.
    return queryClient.invalidateQueries({ queryKey: KEY });
  }

  const read = useMutation({
    mutationFn: markNotificationRead,
    onMutate: () => setFeedback(null),
    onSuccess: (_data, id) => update("active", (state) => markRead(state, id)),
    onError: (error) =>
      setFeedback({ kind: "error", text: errorText(error, "Não foi possível marcar como lida.") }),
    onSettled: settled,
  });

  const readAll = useMutation({
    mutationFn: markNotificationsRead,
    onMutate: () => setFeedback(null),
    onSuccess: () => {
      update("active", markAllRead);
      setFeedback({ kind: "success", text: "Todos os avisos foram marcados como lidos." });
    },
    onError: (error) =>
      setFeedback({
        kind: "error",
        text: errorText(error, "Não foi possível marcar os avisos como lidos."),
      }),
    onSettled: settled,
  });

  const remove = useMutation({
    mutationFn: deleteNotification,
    onMutate: () => setFeedback(null),
    onSuccess: (_data, id) => {
      update("active", (state) => ({
        ...dropNotification(state, id),
        trashCount: state.trashCount + 1,
      }));
      setFeedback({ kind: "success", text: "Aviso movido para a lixeira.", undoId: id });
    },
    onError: (error) =>
      setFeedback({ kind: "error", text: errorText(error, "Não foi possível excluir o aviso.") }),
    onSettled: settled,
  });

  const restore = useMutation({
    mutationFn: restoreNotification,
    onMutate: () => setFeedback(null),
    onSuccess: (_data, id) => {
      update("trash", (state) => ({
        ...dropNotification(state, id),
        trashCount: Math.max(0, state.trashCount - 1),
      }));
      setFeedback({ kind: "success", text: "Aviso restaurado." });
    },
    onError: (error) =>
      setFeedback({ kind: "error", text: errorText(error, "Não foi possível restaurar o aviso.") }),
    onSettled: settled,
  });

  const purge = useMutation({
    mutationFn: purgeNotification,
    onMutate: () => setFeedback(null),
    onSuccess: (_data, id) => {
      update("trash", (state) => ({
        ...dropNotification(state, id),
        trashCount: Math.max(0, state.trashCount - 1),
      }));
      setFeedback({ kind: "success", text: "Aviso excluído de vez." });
    },
    onError: (error) =>
      setFeedback({
        kind: "error",
        text: errorText(error, "Não foi possível excluir o aviso definitivamente."),
      }),
    onSettled: settled,
  });

  return {
    read,
    readAll,
    remove,
    restore,
    purge,
    feedback,
    clearFeedback: () => setFeedback(null),
    busy:
      read.isPending ||
      readAll.isPending ||
      remove.isPending ||
      restore.isPending ||
      purge.isPending,
  };
}
