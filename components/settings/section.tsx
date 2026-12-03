import type { ReactNode } from "react";

import { ApiError } from "@/lib/client-api";

export type Status = { kind: "ok" | "error"; text: string } | null;

export function errorText(reason: unknown, fallback: string): string {
  return reason instanceof ApiError ? reason.message : fallback;
}

/** One line under a form: what happened, announced to screen readers. It keeps its height so nothing jumps. */
export function StatusLine({ status }: { status: Status }) {
  return (
    <p
      className={`mt-2 min-h-6 text-sm ${status?.kind === "error" ? "text-danger" : "text-forest"}`}
      role={status?.kind === "error" ? "alert" : "status"}
    >
      {status?.text}
    </p>
  );
}

/** A block of the settings page. `id` lets the "Complete seu cadastro" notice link to it. */
export function Section({
  title,
  id,
  description,
  children,
}: {
  title: string;
  id?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="mt-8 scroll-mt-24">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {description ? <p className="mt-1 text-sm leading-[1.5] text-muted">{description}</p> : null}
      {children}
    </section>
  );
}
