"use client";

import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

import { useSlidePanel } from "@/components/motion/slide-panel";
import { usePresence } from "@/components/motion/use-presence";
import { lockPageScroll } from "@/components/ui/modal";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * A panel that slides in from the right edge over the page. It stays mounted for the length of the
 * exit animation, keeps keyboard focus inside while it is open and hands focus back to whatever
 * opened it. Escape, the backdrop and the caller's own close button all call `onClose`.
 *
 * Any dialog opened from inside must be rendered next to the drawer, not in it: the panel keeps a
 * transform while it animates, which would turn its `fixed` children into panel-relative boxes.
 */
export function Drawer({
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
  const [present, done] = usePresence(open);
  const root = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  // Callers pass a new onClose on every render; a ref keeps one listener for as long as it is open.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useSlidePanel({ open, present, done, side: "right", root, panel, backdrop });

  // The page scrolls again, and focus goes back to the opener, as soon as the exit starts.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const unlock = lockPageScroll();
    panel.current?.focus({ preventScroll: true });
    return () => {
      unlock();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      // A confirmation dialog opened from the panel gets the first Escape.
      if (
        event.key === "Escape" &&
        !document.querySelector('[data-modal-root]:not([data-state="closed"])')
      ) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function keepFocusInside(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab" || !panel.current) return;
    const targets = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = targets[0];
    const last = targets[targets.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!present) return null;
  const state = open ? "open" : "closed";
  return (
    <div
      ref={root}
      className="fixed inset-0 z-40"
      data-drawer-root
      data-state={state}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
    >
      <div
        ref={backdrop}
        aria-hidden
        data-state={state}
        className="absolute inset-0 bg-[rgb(26_20_16/0.45)]"
        onClick={onClose}
      />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-state={state}
        onKeyDown={keepFocusInside}
        className="absolute inset-y-0 right-0 flex w-full flex-col overflow-hidden bg-cream pt-[env(safe-area-inset-top)] text-ink shadow-[-12px_0_40px_rgb(0_0_0/0.25)] outline-none sm:w-[420px] sm:max-w-[calc(100vw-2rem)] sm:rounded-l-3xl"
      >
        {children}
      </aside>
    </div>
  );
}
