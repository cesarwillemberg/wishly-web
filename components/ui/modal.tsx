"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { cn } from "@/lib/utils";

export function Modal({
  open,
  title,
  onClose,
  children,
  framed = true,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** When false, the child lays out the sticky header, scrolling body, and footer. */
  framed?: boolean;
}) {
  // Callers pass a new onClose on every render; a ref keeps one listener for as long as it is open.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    return lockPageScroll();
  }, [open]);

  if (!open) return null;
  return (
    <ModalFrame title={title} onClose={onClose} framed={framed}>
      {children}
    </ModalFrame>
  );
}

/**
 * The look of a dialog: backdrop, sheet and scrolling body. `Modal` adds the behavior (Escape, scroll
 * lock); the placeholder shown while a dialog's code loads uses the frame alone, so both look the same.
 */
export function ModalFrame({
  title,
  onClose,
  children,
  framed = true,
  busy = false,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
  framed?: boolean;
  busy?: boolean;
}) {
  return (
    <div
      data-modal-root
      className="fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[rgb(26_20_16/0.45)] pt-[env(safe-area-inset-top)] sm:items-center sm:p-6 sm:pt-[max(1.5rem,env(safe-area-inset-top))]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        aria-busy={busy || undefined}
        className="flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl bg-cream text-ink shadow-[0_12px_40px_rgb(0_0_0/0.25)] sm:max-h-[92dvh] sm:max-w-[460px] sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        {framed ? (
          <ModalScroll className="px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {children}
          </ModalScroll>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function ModalScroll({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn("modal-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain", className)}
    >
      {children}
    </div>
  );
}

/**
 * Stops the page, and any panel behind the dialog, from scrolling. The panels are the elements
 * marked `data-scroll-lock` (see globals.css); mark any new scrolling container the same way.
 * A counter keeps stacked dialogs from unlocking the page while one is still open.
 */
let lockCount = 0;

export function lockPageScroll() {
  const root = document.documentElement;
  lockCount += 1;
  root.dataset.modalOpen = "true";
  return () => {
    lockCount -= 1;
    if (lockCount > 0) return;
    lockCount = 0;
    delete root.dataset.modalOpen;
  };
}
