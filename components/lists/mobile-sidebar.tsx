"use client";

import { useRef, type ReactNode } from "react";

import { useSlidePanel } from "@/components/motion/slide-panel";
import { usePresence } from "@/components/motion/use-presence";
import { cn } from "@/lib/utils";

/**
 * The list sidebar on phones: it slides in from the left edge over the page and back out when the
 * backdrop is tapped or a list is chosen. While it leaves it ignores the pointer and is hidden from
 * assistive tech. The account menu inside opens in a portal, so the slide never moves it.
 */
export function MobileSidebar({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const [present, done] = usePresence(open);
  const root = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useSlidePanel({ open, present, done, side: "left", root, panel, backdrop });

  if (!present) return null;
  return (
    <div
      ref={root}
      data-mobile-sidebar
      data-state={open ? "open" : "closed"}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      className={cn("fixed inset-0 z-40 lg:hidden", !open && "pointer-events-none")}
      onClick={onClose}
    >
      <div ref={backdrop} className="absolute inset-0 bg-[rgb(26_20_16/0.45)]" />
      <div
        ref={panel}
        className="absolute inset-y-0 left-0 w-[min(100%,320px)]"
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
