"use client";

import { lazy, Suspense, useEffect, useState } from "react";

import { ConsentBanner } from "./consent-banner";
import { onOpenConsentPreferences } from "./consent-store";

const loadPreferences = () =>
  import("./consent-preferences").then((module) => ({ default: module.ConsentPreferences }));
const ConsentPreferences = lazy(loadPreferences);
const preloadPreferences = () => void loadPreferences();

/**
 * Mounted once in the root layout: the notice, and the preferences panel that the notice, the
 * settings page and the legal pages open. The panel's code loads on demand.
 */
export function ConsentManager() {
  // `opens` changes on every opening, so the panel remounts with the saved choice.
  const [panel, setPanel] = useState({ open: false, opens: 0 });

  useEffect(
    () =>
      onOpenConsentPreferences(() => {
        preloadPreferences();
        setPanel((current) => ({ open: true, opens: current.opens + 1 }));
      }),
    [],
  );

  return (
    <>
      <ConsentBanner
        onCustomize={() => setPanel((current) => ({ open: true, opens: current.opens + 1 }))}
        onCustomizeIntent={preloadPreferences}
      />
      {panel.opens > 0 ? (
        <Suspense fallback={null}>
          <ConsentPreferences
            key={panel.opens}
            open={panel.open}
            onClose={() => setPanel((current) => ({ ...current, open: false }))}
          />
        </Suspense>
      ) : null}
    </>
  );
}
