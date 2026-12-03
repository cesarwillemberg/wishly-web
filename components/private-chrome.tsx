"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { AppShell, UserContext } from "@/components/app-shell";
import { OnboardingProvider } from "@/components/onboarding/onboarding-provider";
import type { SessionUser } from "@/lib/api/parse";

export function PrivateChrome({ user, children }: { user: SessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const frame = /^\/list\/[^/]+$/.test(pathname) ? (
    children
  ) : (
    <AppShell user={user}>{children}</AppShell>
  );
  // Opacity only (no transform), so the fixed dialogs inside keep pinning to the window.
  return (
    <UserContext value={user}>
      <OnboardingProvider userId={user.id}>
        <div className="page-in">{frame}</div>
      </OnboardingProvider>
    </UserContext>
  );
}
