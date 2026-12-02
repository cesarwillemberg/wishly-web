import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Placeholder pieces for content that is still loading. They carry no data, so the server HTML and
 * the first browser render always match (no random widths). Give a block the size of what it
 * stands for, so nothing moves when the real content arrives.
 */

/** One block. Pass the size and radius with classes, for example `h-6 w-40`. */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("skeleton block rounded-lg", className)} />;
}

/** A line of text: `h-4` by default, `lines` of them stacked, the last one shorter. */
export function SkeletonText({
  lines = 1,
  className,
  lineClassName,
}: {
  lines?: number;
  className?: string;
  lineClassName?: string;
}) {
  return (
    <span aria-hidden className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }, (_, index) => (
        <span
          key={index}
          className={cn(
            "skeleton block h-4 rounded",
            lines > 1 && index === lines - 1 ? "w-2/3" : "w-full",
            lineClassName,
          )}
        />
      ))}
    </span>
  );
}

/**
 * Wraps a group of skeletons. Screen readers hear `label` once instead of nothing, and the group
 * fades in after a short delay so a fast answer never flashes it.
 */
export function LoadingRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={cn("loading-in", className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
