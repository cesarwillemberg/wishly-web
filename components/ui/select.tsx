import { ChevronDown } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/lib/utils";

import { INVALID_CLASS } from "./field";

/** A native select (the best picker on phones) drawn like `Input`. */
export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-12 w-full cursor-pointer appearance-none rounded-lg border border-control bg-surface ps-4 pe-11 text-base text-ink outline-none focus-visible:border-accent focus-visible:ring-[1.4px] focus-visible:ring-accent disabled:cursor-default disabled:opacity-55",
          INVALID_CLASS,
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute end-4 top-1/2 size-5 -translate-y-1/2 text-muted"
      />
    </div>
  );
}
