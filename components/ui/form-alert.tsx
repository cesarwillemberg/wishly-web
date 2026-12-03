import { CircleAlert, CircleCheck, Info } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type Kind = "error" | "success" | "info";

const STYLE: Record<Kind, string> = {
  error: "border-danger/30 bg-danger/8 text-danger",
  success: "border-forest/30 bg-forest/8 text-forest",
  info: "border-line bg-cream text-ink",
};

/**
 * A message for the whole form. Errors are announced at once (`alert`); the others politely (`status`).
 * Always rendered by the caller only while there is something to say, so it never leaves an empty box.
 */
export function FormAlert({
  kind = "error",
  children,
  className,
}: {
  kind?: Kind;
  children: ReactNode;
  className?: string;
}) {
  const Icon = kind === "error" ? CircleAlert : kind === "success" ? CircleCheck : Info;
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "page-in flex items-start gap-3 rounded-lg border px-4 py-3 text-[15px] leading-[1.45]",
        STYLE[kind],
        className,
      )}
    >
      <Icon aria-hidden className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
