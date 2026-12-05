"use client";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { pixYearEnding, type PlanInfo } from "@/lib/plans";
import { cn } from "@/lib/utils";

const DATE = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric" });

/**
 * The end of a Plus year paid by Pix, shown in its last `PIX_NOTICE_DAYS` days. The plan only
 * arrives through React Query after hydration, so reading the clock here never differs from the
 * server HTML, which has no plan and renders nothing.
 */
export function PixYearNotice({
  info,
  showLink = true,
  className,
}: {
  info: PlanInfo | null | undefined;
  showLink?: boolean;
  className?: string;
}) {
  const end = pixYearEnding(info, new Date());
  if (!end) return null;

  return (
    <div
      role="status"
      data-testid="pix-year-notice"
      className={cn("mt-4 rounded-2xl bg-cream p-4", className)}
    >
      <p className="font-semibold text-ink">Seu Wishly Plus termina em {DATE.format(end)}.</p>
      <p className="mt-1 text-sm leading-[1.5] text-muted">
        Ele foi pago por Pix e não renova sozinho. Para continuar, pague mais um ano ou assine no
        cartão.
      </p>
      {showLink ? (
        <Button asChild size="sm" className="mt-3">
          <Link href="/plano">Pagar mais um ano</Link>
        </Button>
      ) : null}
    </div>
  );
}
