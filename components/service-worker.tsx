"use client";

import { useEffect, useRef, useState } from "react";

import { play, useGSAP } from "@/components/motion/gsap";
import { usePresence } from "@/components/motion/use-presence";
import { Button } from "@/components/ui/button";
import { DURATION, EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Registers the service worker (production only) and tells the person when a new version of the
 * site is ready. A new worker never takes over by itself: it waits until "Atualizar" is pressed,
 * then the page reloads once, so nobody loses a half-filled form to a surprise reload.
 */
export function ServiceWorkerManager() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const requested = useRef(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let registration: ServiceWorkerRegistration | undefined;

    const offerUpdate = (worker: ServiceWorker | null) => {
      // Without a controller this is the very first install, not an update.
      if (!cancelled && worker && container.controller) {
        setDismissed(false);
        setWaiting(worker);
      }
    };

    const onControllerChange = () => {
      if (requested.current) window.location.reload();
    };

    const checkForUpdate = () => {
      if (document.visibilityState === "visible") void registration?.update().catch(() => {});
    };

    container.addEventListener("controllerchange", onControllerChange);
    document.addEventListener("visibilitychange", checkForUpdate);

    container
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .then((reg) => {
        if (cancelled) return;
        registration = reg;
        offerUpdate(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed") offerUpdate(installing);
          });
        });
        timer = setInterval(checkForUpdate, CHECK_EVERY_MS);
      })
      .catch(() => {
        // The site works without the worker; there is nothing to show the person.
      });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      container.removeEventListener("controllerchange", onControllerChange);
      document.removeEventListener("visibilitychange", checkForUpdate);
    };
  }, []);

  // The notice rises from the bottom edge and, after "Depois", sinks back before it unmounts.
  const visible = Boolean(waiting) && !dismissed;
  const [present, done] = usePresence(visible);
  const card = useRef<HTMLDivElement>(null);
  useGSAP(
    () => {
      if (!present || !card.current) return;
      if (visible) {
        play(
          card.current,
          { yPercent: 120, opacity: 0 },
          {
            yPercent: 0,
            opacity: 1,
            duration: DURATION.slow,
            ease: EASE.enter,
            overwrite: true,
            clearProps: "transform,opacity",
          },
          card.current,
        );
      } else {
        play(
          card.current,
          null,
          {
            yPercent: 120,
            opacity: 0,
            duration: DURATION.base,
            ease: EASE.exit,
            overwrite: true,
            onComplete: done,
          },
          card.current,
        );
      }
    },
    { dependencies: [visible, present] },
  );

  if (!present || !waiting) return null;
  return (
    <div
      role="status"
      aria-hidden={!visible || undefined}
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]",
        !visible && "pointer-events-none",
      )}
    >
      <div
        ref={card}
        data-motion="update-notice"
        className="flex w-full max-w-md flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-paper shadow-[0_12px_40px_rgb(0_0_0/0.25)]"
      >
        <p className="min-w-0 flex-1 basis-48 font-semibold">Há uma nova versão do Wishly.</p>
        <Button
          type="button"
          variant="ghost"
          className="text-paper"
          onClick={() => setDismissed(true)}
        >
          Depois
        </Button>
        <Button
          type="button"
          onClick={() => {
            requested.current = true;
            waiting.postMessage({ type: "SKIP_WAITING" });
          }}
        >
          Atualizar
        </Button>
      </div>
    </div>
  );
}
