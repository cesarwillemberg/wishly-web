"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { isWide, play, useGSAP } from "@/components/motion/gsap";
import { usePresence } from "@/components/motion/use-presence";
import { DURATION, EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

export function Modal({
  open,
  title,
  onClose,
  children,
  framed = true,
  onExited,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** When false, the child lays out the sticky header, scrolling body, and footer. */
  framed?: boolean;
  /** Called once the dialog has animated out and left the page. */
  onExited?: () => void;
}) {
  // Callers pass a new onClose on every render; a ref keeps one listener for as long as it is open.
  const onCloseRef = useRef(onClose);
  const onExitedRef = useRef(onExited);
  useEffect(() => {
    onCloseRef.current = onClose;
    onExitedRef.current = onExited;
  });
  const [present, done] = usePresence(open);
  // While it animates out the dialog keeps what it last showed: callers often clear that data
  // together with `open` (`{editor ? <ItemForm /> : null}`), which would empty the closing sheet.
  const [shown, setShown] = useState({ title, children });
  if (open && (shown.title !== title || shown.children !== children)) {
    setShown({ title, children });
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // The page scrolls again as soon as the exit starts.
  useEffect(() => {
    if (!open) return;
    return lockPageScroll();
  }, [open]);

  if (!present) return null;
  const content = open ? { title, children } : shown;
  return (
    <ModalFrame
      title={content.title}
      onClose={onClose}
      framed={framed}
      closing={!open}
      onExited={() => {
        done();
        onExitedRef.current?.();
      }}
    >
      {content.children}
    </ModalFrame>
  );
}

/**
 * When the placeholder of a dialog whose code is loading (`busy`) gives way to the real dialog, the
 * sheet is already on screen: the real one must not slide in a second time.
 */
let placeholderGoneAt = -Infinity;
const HANDOFF_MS = 80;

/**
 * The look of a dialog: backdrop, sheet and scrolling body. `Modal` adds the behavior (Escape, scroll
 * lock, exit); the placeholder shown while a dialog's code loads uses the frame alone, so both look
 * the same. On phones the sheet rises from the bottom edge; on wider screens the card fades in and settles.
 * There is no scale, so content that measures itself on mount (the photo cropper) gets its real size.
 * While `closing`, the frame plays its exit, ignores the pointer and is hidden from assistive tech.
 */
export function ModalFrame({
  title,
  onClose,
  children,
  framed = true,
  busy = false,
  closing = false,
  onExited,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
  framed?: boolean;
  busy?: boolean;
  closing?: boolean;
  onExited?: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const onExitedRef = useRef(onExited);
  useEffect(() => {
    onExitedRef.current = onExited;
  });

  useLayoutEffect(() => {
    if (!busy) return;
    return () => {
      placeholderGoneAt = performance.now();
    };
  }, [busy]);

  useGSAP(() => {
    if (!busy && performance.now() - placeholderGoneAt < HANDOFF_MS) return;
    const wide = isWide();
    const duration = wide ? DURATION.base : DURATION.slow;
    play(
      root.current,
      { opacity: 0 },
      { opacity: 1, duration: DURATION.base, ease: EASE.enter, clearProps: "opacity" },
      root.current,
    );
    play(
      sheet.current,
      wide ? { opacity: 0, y: 12 } : { yPercent: 100 },
      {
        ...(wide ? { opacity: 1, y: 0 } : { yPercent: 0 }),
        duration,
        ease: EASE.enter,
        clearProps: "transform,opacity",
      },
      root.current,
    );
  }, []);

  const wasClosing = useRef(false);
  useGSAP(
    () => {
      const wide = isWide();
      if (closing) {
        wasClosing.current = true;
        const duration = wide ? DURATION.fast : DURATION.base;
        const exit = { duration, ease: EASE.exit, overwrite: true } as const;
        play(root.current, null, { ...exit, opacity: 0 }, root.current);
        play(
          sheet.current,
          null,
          {
            ...exit,
            ...(wide ? { y: 6 } : { yPercent: 100 }),
            onComplete: () => onExitedRef.current?.(),
          },
          root.current,
        );
      } else if (wasClosing.current) {
        // Reopened in the middle of the exit: bring the sheet back from where it is.
        wasClosing.current = false;
        const back = {
          duration: DURATION.base,
          ease: EASE.enter,
          overwrite: true,
          clearProps: "transform,opacity",
        } as const;
        play(root.current, null, { ...back, opacity: 1 }, root.current);
        play(sheet.current, null, { ...back, y: 0, yPercent: 0 }, root.current);
      }
    },
    { dependencies: [closing] },
  );

  return (
    <div
      ref={root}
      data-modal-root
      data-state={closing ? "closed" : "open"}
      aria-hidden={closing || undefined}
      inert={closing || undefined}
      className={cn(
        "fixed inset-0 z-50 flex items-end justify-center overflow-hidden bg-[rgb(26_20_16/0.45)] pt-[env(safe-area-inset-top)] sm:items-center sm:p-6 sm:pt-[max(1.5rem,env(safe-area-inset-top))]",
        closing && "pointer-events-none",
      )}
      onClick={onClose}
    >
      <div
        ref={sheet}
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
