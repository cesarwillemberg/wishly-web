"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import type { ListRole } from "@/lib/domain";
import {
  EMPTY_ONBOARDING,
  ONBOARDING_EVENT,
  isOnboardingDisabled,
  markCategoriesUsed as withCategoriesUsed,
  markTourCompleted,
  markTourSeen,
  parseOnboarding,
  readOnboarding,
  readOnboardingRaw,
  setChecklistDismissed,
  tourSteps,
  writeOnboarding,
  type OnboardingState,
  type TourPage,
} from "@/lib/onboarding";

import type { TourHandle } from "@/components/onboarding/tour-runner";

type TourTarget = { page: TourPage; role: ListRole };

type OnboardingContextValue = {
  /** False on the server, while hydrating, and when onboarding is turned off in this browser. */
  enabled: boolean;
  state: OnboardingState;
  /** The tour of the page on screen, when it has one. */
  currentTour: TourTarget | null;
  startTour: (target?: TourTarget) => void;
  showChecklist: () => void;
  dismissChecklist: () => void;
  markCategoriesUsed: () => void;
  registerTour: (target: TourTarget) => () => void;
};

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function useOnboarding(): OnboardingContextValue {
  const value = useContext(OnboardingContext);
  if (!value) throw new Error("OnboardingProvider ausente");
  return value;
}

const loadTourRunner = () => import("@/components/onboarding/tour-runner");

/** Starts the download of driver.js ahead of a click on "Ver tour". */
export const preloadTourRunner = () => void loadTourRunner();

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(ONBOARDING_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(ONBOARDING_EVENT, onChange);
  };
}

const SERVER_SNAPSHOT = "ssr";

/** Gives the Radix menu time to close and hand focus back before the tour takes it. */
const START_DELAY_MS = 150;
/** First visits wait a moment, so the page settles before the overlay comes up. */
const AUTO_START_DELAY_MS = 700;

export function OnboardingProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const pathname = usePathname();
  // A string snapshot, so React compares by value and the JSON is parsed once per change.
  const snapshot = useSyncExternalStore(
    subscribe,
    () =>
      isOnboardingDisabled(localStorage)
        ? "off"
        : `on:${readOnboardingRaw(localStorage, userId) ?? ""}`,
    () => SERVER_SNAPSHOT,
  );
  const enabled = snapshot.startsWith("on:");
  const state = useMemo(
    () => (enabled ? parseOnboarding(snapshot.slice(3) || null) : EMPTY_ONBOARDING),
    [enabled, snapshot],
  );

  const update = useCallback(
    (change: (current: OnboardingState) => OnboardingState) => {
      const current = readOnboarding(localStorage, userId);
      const next = change(current);
      if (next === current) return;
      writeOnboarding(localStorage, userId, next);
      window.dispatchEvent(new Event(ONBOARDING_EVENT));
    },
    [userId],
  );

  const active = useRef<TourHandle | "starting" | null>(null);

  const [currentTour, setCurrentTour] = useState<TourTarget | null>(null);
  const currentTourRef = useRef(currentTour);
  useEffect(() => {
    currentTourRef.current = currentTour;
  }, [currentTour]);

  const registerTour = useCallback((target: TourTarget) => {
    setCurrentTour(target);
    return () => setCurrentTour((current) => (current === target ? null : current));
  }, []);

  const startTour = useCallback(
    (requested?: TourTarget) => {
      const target = requested ?? currentTourRef.current;
      if (!target || active.current) return;
      active.current = "starting";
      const steps = tourSteps(target.page, target.role);
      const begin = async () => {
        try {
          const { runTour } = await loadTourRunner();
          // A dialog opened meanwhile, or the page changed: try again another time.
          if (
            active.current !== "starting" ||
            document.documentElement.dataset.modalOpen === "true"
          ) {
            if (active.current === "starting") active.current = null;
            return;
          }
          const handle = runTour(steps, {
            onEnd: (finished) => {
              active.current = null;
              if (finished) update(markTourCompleted);
            },
          });
          active.current = handle;
          if (handle) update((current) => markTourSeen(current, target.page));
        } catch {
          // The chunk failed to load (offline, new deploy): the page keeps working without it.
          active.current = null;
        }
      };
      window.setTimeout(() => void begin(), START_DELAY_MS);
    },
    [update],
  );

  // Moving to another page ends the tour of the previous one.
  useEffect(() => {
    return () => {
      const current = active.current;
      active.current = null;
      if (current && current !== "starting") current.stop();
    };
  }, [pathname]);

  const showChecklist = useCallback(() => update((s) => setChecklistDismissed(s, false)), [update]);
  const dismissChecklist = useCallback(
    () => update((s) => setChecklistDismissed(s, true)),
    [update],
  );
  const markCategoriesUsed = useCallback(() => update(withCategoriesUsed), [update]);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      enabled,
      state,
      currentTour,
      startTour,
      showChecklist,
      dismissChecklist,
      markCategoriesUsed,
      registerTour,
    }),
    [
      enabled,
      state,
      currentTour,
      startTour,
      showChecklist,
      dismissChecklist,
      markCategoriesUsed,
      registerTour,
    ],
  );

  return <OnboardingContext value={value}>{children}</OnboardingContext>;
}

/**
 * Gives the page a tour: "Ver tour" in the account menu starts it, and it starts on its own the
 * first time the page is ready. `ready` must be false while the page's data is loading or one of
 * its dialogs or drawers is open; `role` is null until the list's role is known.
 */
export function usePageTour(page: TourPage, role: ListRole | null, ready: boolean) {
  const { enabled, state, startTour, registerTour } = useOnboarding();
  const effectiveRole = page === "home" ? "owner" : role;
  const target = useMemo<TourTarget | null>(
    () => (effectiveRole ? { page, role: effectiveRole } : null),
    [page, effectiveRole],
  );

  useEffect(() => {
    if (!target || !enabled) return;
    return registerTour(target);
  }, [target, enabled, registerTour]);

  const seen = state.toursSeen.includes(page);
  useEffect(() => {
    if (!target || !enabled || !ready || seen) return;
    const timer = window.setTimeout(() => startTour(target), AUTO_START_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [target, enabled, ready, seen, startTour]);
}
