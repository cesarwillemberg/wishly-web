"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { lockPageScroll } from "@/components/ui/scroll-lock";

/**
 * A dialog with the look of `Modal` but no animation library: it enters with CSS (`.plain-sheet`,
 * off under `prefers-reduced-motion`) and leaves at once. For pages that must stay light, like the
 * secret Santa participant page. Escape and a tap on the backdrop close it; the page behind stops
 * scrolling through the same counter `Modal` uses.
 */
export function PlainDialog({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const onCloseRef = useRef(onClose);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const unlock = lockPageScroll();
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = sheet.current?.querySelector<HTMLElement>(
      "input, button, textarea, select, a[href], [tabindex]:not([tabindex='-1'])",
    );
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
      previous?.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      data-modal-root
      data-state="open"
      className="plain-backdrop fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[rgb(26_20_16/0.45)] pt-[env(safe-area-inset-top)] sm:items-center sm:p-6 sm:pt-[max(1.5rem,env(safe-area-inset-top))]"
      onClick={() => onCloseRef.current()}
    >
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="plain-sheet flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl bg-cream text-ink shadow-[0_12px_40px_rgb(0_0_0/0.25)] sm:max-h-[92dvh] sm:max-w-[460px] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  );
}
