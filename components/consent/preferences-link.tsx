"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { openConsentPreferences } from "./consent-store";

/** A button that looks like a link and opens the cookie preferences panel. */
export function ConsentPreferencesLink({
  children = "Preferências de cookies",
  className,
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openConsentPreferences}
      className={cn(
        "cursor-pointer rounded font-semibold text-accent underline-offset-4 hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none",
        className,
      )}
    >
      {children}
    </button>
  );
}
