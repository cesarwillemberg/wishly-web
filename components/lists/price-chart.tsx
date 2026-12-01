"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMoney } from "@/lib/money";
import type { ChartPoint } from "@/lib/price-history";

/** Loaded on demand (see price-history-dialog) so the chart library stays out of the list page. */
export default function PriceChart({
  points,
  currency,
}: {
  points: ChartPoint[];
  currency: string | null;
}) {
  return (
    <div className="h-56 w-full" role="img" aria-label="Gráfico do histórico de preço">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={points} margin={{ top: 8, right: 12, bottom: 4, left: 0 }}>
          <CartesianGrid stroke="var(--color-line)" strokeDasharray="3 3" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12 }}
            tickMargin={8}
            padding={{ left: 16, right: 16 }}
            stroke="var(--color-muted)"
          />
          <YAxis
            width={84}
            tick={{ fontSize: 12 }}
            stroke="var(--color-muted)"
            domain={["auto", "auto"]}
            tickFormatter={(value: number) => formatMoney(value, currency)}
          />
          <Tooltip
            formatter={(value) => [formatMoney(Number(value), currency), "Preço"]}
            labelFormatter={(label) => `Em ${String(label)}`}
          />
          <Line
            type="monotone"
            dataKey="price"
            stroke="var(--color-accent)"
            strokeWidth={2}
            dot={{ r: 3 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
