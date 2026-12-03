"use client";

import { Compass, ListChecks } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { preloadTourRunner, useOnboarding } from "@/components/onboarding/onboarding-provider";
import { MenuItem } from "@/components/ui/dropdown-menu";

/**
 * "Primeiros passos" and "Ver tour" for the account menus (app header and list sidebar).
 * `onLeave` runs first, so a drawer holding the menu closes before the tour or the page change.
 */
export function OnboardingMenuItems({ onLeave }: { onLeave?: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { enabled, currentTour, startTour, showChecklist } = useOnboarding();
  if (!enabled) return null;
  return (
    <>
      {currentTour ? (
        <MenuItem
          onPointerEnter={preloadTourRunner}
          onFocus={preloadTourRunner}
          onSelect={() => {
            onLeave?.();
            startTour(currentTour);
          }}
        >
          <Compass className="size-5" />
          Ver tour
        </MenuItem>
      ) : null}
      <MenuItem
        onSelect={() => {
          onLeave?.();
          showChecklist();
          if (pathname !== "/") router.push("/");
        }}
      >
        <ListChecks className="size-5" />
        Primeiros passos
      </MenuItem>
    </>
  );
}
