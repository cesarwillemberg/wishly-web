import { formatMoney } from "./money.ts";

export type PricePoint = { price: number; currency: string | null; checkedAt: string };
export type PriceHistory = { points: PricePoint[]; lowest: number | null; highest: number | null };
export type ChartPoint = { price: number; label: string; checkedAt: string };

function numberOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parsePriceHistory(value: unknown): PriceHistory {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const raw = Array.isArray(record.prices) ? record.prices : [];
  const points = raw.flatMap((entry): PricePoint[] => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Record<string, unknown>;
    const price = numberOrNull(row.price);
    if (price == null || typeof row.checked_at !== "string") return [];
    return [
      {
        price,
        currency: typeof row.currency === "string" ? row.currency : null,
        checkedAt: row.checked_at,
      },
    ];
  });
  const prices = points.map((point) => point.price);
  return {
    points,
    lowest: numberOrNull(record.lowest) ?? (prices.length ? Math.min(...prices) : null),
    highest: numberOrNull(record.highest) ?? (prices.length ? Math.max(...prices) : null),
  };
}

function shortDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" }).format(date);
}

/** Oldest first, with a short `dd/mm` label for the chart axis. */
export function chartPoints(points: PricePoint[]): ChartPoint[] {
  return [...points]
    .sort((a, b) => Date.parse(a.checkedAt) - Date.parse(b.checkedAt))
    .map((point) => ({
      price: point.price,
      label: shortDate(point.checkedAt),
      checkedAt: point.checkedAt,
    }));
}

export function historySummary(history: PriceHistory): string {
  if (history.points.length === 0) return "Ainda não há histórico de preço.";
  if (history.points.length === 1) return "Só há uma leitura de preço até agora.";
  const sorted = chartPoints(history.points);
  const last = sorted[sorted.length - 1];
  const currency = history.points[0]?.currency ?? null;
  const parts = [
    `Menor: ${formatMoney(history.lowest ?? 0, currency)}`,
    `Maior: ${formatMoney(history.highest ?? 0, currency)}`,
    `Agora: ${formatMoney(last?.price ?? 0, currency)}`,
  ];
  return parts.join(" · ");
}
