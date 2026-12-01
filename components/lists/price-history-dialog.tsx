"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { fetchPriceHistory } from "@/lib/client-api";
import type { WishItem } from "@/lib/domain";
import { chartPoints, historySummary } from "@/lib/price-history";

const PriceChart = dynamic(() => import("@/components/lists/price-chart"), {
  ssr: false,
  loading: () => <div className="h-56 w-full animate-pulse rounded-2xl bg-surface" />,
});

export function PriceHistoryDialog({ item, onClose }: { item: WishItem; onClose: () => void }) {
  const history = useQuery({
    queryKey: ["price-history", item.id],
    queryFn: () => fetchPriceHistory(item.id),
    retry: 0,
  });
  const data = history.data;
  const points = data ? chartPoints(data.points) : [];

  return (
    <Modal open title={`Histórico de preço de ${item.name}`} onClose={onClose}>
      <h2 className="font-display text-2xl font-semibold">Histórico de preço</h2>
      <p className="mt-1 truncate text-sm text-muted">{item.name}</p>
      {history.isPending ? (
        <p className="mt-4 text-muted" role="status">
          Carregando…
        </p>
      ) : history.isError || !data ? (
        <p className="mt-4 text-danger" role="alert">
          Não foi possível carregar o histórico agora.
        </p>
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
