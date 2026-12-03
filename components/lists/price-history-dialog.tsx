"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";

import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { Modal } from "@/components/ui/modal";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { fetchPriceHistory } from "@/lib/client-api";
import type { WishItem } from "@/lib/domain";
import { chartPoints, historySummary } from "@/lib/price-history";

const PriceChart = dynamic(() => import("@/components/lists/price-chart"), {
  ssr: false,
  loading: () => <Skeleton className="h-56 w-full rounded-2xl" />,
});

export function PriceHistoryDialog({
  item,
  open = true,
  onClose,
  onExited,
}: {
  item: WishItem;
  open?: boolean;
  onClose: () => void;
  onExited?: () => void;
}) {
  const history = useQuery({
    queryKey: ["price-history", item.id],
    queryFn: () => fetchPriceHistory(item.id),
    retry: 0,
  });
  const data = history.data;
  const points = data ? chartPoints(data.points) : [];

  return (
    <Modal
      open={open}
      title={`Histórico de preço de ${item.name}`}
      onClose={onClose}
      onExited={onExited}
    >
      <h2 className="font-display text-2xl font-semibold">Histórico de preço</h2>
      <p className="mt-1 truncate text-sm text-muted">{item.name}</p>
      {history.isPending ? (
        <LoadingRegion label="Carregando o histórico" className="mt-4">
          <Skeleton className="h-56 w-full rounded-2xl" />
          <Skeleton className="mt-3 h-4 w-3/4 rounded" />
        </LoadingRegion>
      ) : history.isError || !data ? (
        <LoadError
          className="mt-4"
          message="Não foi possível carregar o histórico agora."
          onRetry={() => void history.refetch()}
          variant="outline"
          size="sm"
        />
      ) : (
        <>
          {points.length >= 2 ? (
            <div className="mt-4">
              <PriceChart points={points} currency={data.points[0]?.currency ?? item.currency} />
            </div>
          ) : null}
          <p className="mt-3 text-sm">{historySummary(data)}</p>
        </>
      )}
      <div className="mt-4 flex justify-end">
        <Button variant="outline" onClick={onClose}>
          Fechar
        </Button>
      </div>
    </Modal>
  );
}
