import { Bell, BellOff, CheckCheck, Trash2, type LucideIcon } from "lucide-react";

import { LoadError } from "@/components/ui/load-error";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import type { NotificationTab } from "@/lib/notifications";
import { cn } from "@/lib/utils";

/** Rows shaped like notifications. They carry no data, so the server HTML and the first render match. */
export function NotificationsSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion label="Carregando os avisos" className={cn("grid gap-1", className)}>
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-start gap-3 p-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-5 w-3/4 rounded" />
            <Skeleton className="mt-2 h-4 w-full rounded" />
            <Skeleton className="mt-2 h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  );
}

export function NotificationsError({
  onRetry,
  className,
}: {
  onRetry: () => void;
  className?: string;
}) {
  return (
    <LoadError
      className={className}
      message="Não foi possível carregar os avisos agora."
      onRetry={onRetry}
      variant="outline"
      size="sm"
    />
  );
}

const EMPTY: Record<NotificationTab, { icon: LucideIcon; title: string; text: string }> = {
  all: {
    icon: Bell,
    title: "Nenhuma queda de preço por aqui.",
    text: "Quando o preço de um item das suas listas cair, o aviso aparece aqui.",
  },
  unread: {
    icon: CheckCheck,
    title: "Tudo em dia.",
    text: "Você não tem avisos para ler.",
  },
  read: {
    icon: BellOff,
    title: "Nenhum aviso lido.",
    text: "Os avisos que você marcar como lidos ficam nesta aba.",
  },
  trash: {
    icon: Trash2,
    title: "A lixeira está vazia.",
    text: "Os avisos que você excluir ficam aqui até você restaurá-los ou excluí-los de vez.",
  },
};

export function NotificationsEmpty({
  tab,
  className,
}: {
  tab: NotificationTab;
  className?: string;
}) {
  const { icon: Icon, title, text } = EMPTY[tab];
  return (
    <div className={cn("flex flex-col items-center px-4 py-10 text-center", className)}>
      <span
        aria-hidden
        className="grid size-14 place-items-center rounded-full bg-chip text-accent"
      >
        <Icon className="size-6" />
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 max-w-[30ch] text-sm text-muted">{text}</p>
    </div>
  );
}
