import "server-only";

import { cepDigits, normalizeBrasilApi, normalizeViaCep, type CepAddress } from "@/lib/cep";

export type CepLookup =
  { status: "found"; address: CepAddress } | { status: "not_found" } | { status: "unavailable" };

const LOOKUP_TIMEOUT_MS = 4_000;

function viaCepBase(): string {
  return (process.env.CEP_VIACEP_URL?.trim() || "https://viacep.com.br/ws").replace(/\/+$/, "");
}

function brasilApiBase(): string {
  return (process.env.CEP_BRASILAPI_URL?.trim() || "https://brasilapi.com.br/api/cep/v2").replace(
    /\/+$/,
    "",
  );
}

type Reading = { kind: "found"; address: CepAddress } | { kind: "missing" } | { kind: "down" };

async function read(
  url: string,
  normalize: (data: unknown) => CepAddress | null,
  missingStatus: number | null,
): Promise<Reading> {
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      cache: "no-store",
    });
    if (missingStatus !== null && response.status === missingStatus) return { kind: "missing" };
    if (!response.ok) return { kind: "down" };
    const address = normalize((await response.json()) as unknown);
    return address ? { kind: "found", address } : { kind: "missing" };
  } catch {
    return { kind: "down" };
  }
}

/**
 * ViaCEP first, BrasilAPI when ViaCEP does not know the CEP or is down. The browser never calls
 * either one, so the page's Content-Security-Policy stays at `connect-src 'self'`.
 */
export async function lookupCep(value: string): Promise<CepLookup> {
  const cep = cepDigits(value);
  if (cep.length !== 8) return { status: "not_found" };
  const first = await read(`${viaCepBase()}/${cep}/json/`, normalizeViaCep, 400);
  if (first.kind === "found") return { status: "found", address: first.address };
  const second = await read(`${brasilApiBase()}/${cep}`, normalizeBrasilApi, 404);
  if (second.kind === "found") return { status: "found", address: second.address };
  // "Not found" only when a service said so; two services down is a different problem.
  if (first.kind === "missing" || second.kind === "missing") return { status: "not_found" };
  return { status: "unavailable" };
}
