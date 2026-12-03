"use client";

import { useEffect, useRef, useState } from "react";

import { cepDigits, type CepAddress } from "@/lib/cep";

export type CepState = "idle" | "loading" | "found" | "missing" | "down";

type Result = { digits: string; status: "found" | "missing" | "down" };

/**
 * Looks the address up once, when a Brazilian CEP is complete (the server asks ViaCEP, then
 * BrasilAPI). `onFound` fills the form; the person can still correct every field. The state is
 * worked out from the last answer, so a CEP that is being asked about shows as loading, and an
 * edited one cancels the pending ask.
 */
export function useCepLookup({
  enabled,
  postalCode,
  onFound,
}: {
  enabled: boolean;
  postalCode: string;
  onFound: (address: CepAddress) => void;
}): CepState {
  const [result, setResult] = useState<Result | null>(null);
  const found = useRef(onFound);
  useEffect(() => {
    found.current = onFound;
  });

  const digits = cepDigits(postalCode);
  const active = enabled && digits.length === 8;

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    fetch(`/api/cep/${digits}`, {
      signal: controller.signal,
      headers: { accept: "application/json" },
    })
      .then(async (response) => {
        if (response.status === 404) return setResult({ digits, status: "missing" });
        if (!response.ok) return setResult({ digits, status: "down" });
        found.current((await response.json()) as CepAddress);
        setResult({ digits, status: "found" });
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setResult({ digits, status: "down" });
        }
      });
    return () => controller.abort();
  }, [active, digits]);

  if (!active) return "idle";
  return result?.digits === digits ? result.status : "loading";
}
