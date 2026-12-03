/** CEP helpers and the two lookup services' answers, turned into one shape. */

export type CepAddress = { state: string; city: string; district: string; street: string };

export function cepDigits(value: string): string {
  return value.replace(/\D/g, "").slice(0, 8);
}

export function formatCep(value: string): string {
  const digits = cepDigits(value);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function isCompleteCep(value: string): boolean {
  return cepDigits(value).length === 8;
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function build(state: string, city: string, district: string, street: string): CepAddress | null {
  const upper = state.toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper) || !city) return null;
  return { state: upper, city, district, street };
}

/** ViaCEP answers 200 with `{ "erro": true }` for a CEP that does not exist. */
export function normalizeViaCep(data: unknown): CepAddress | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  if (record.erro === true || record.erro === "true") return null;
  return build(
    text(record.uf),
    text(record.localidade),
    text(record.bairro),
    text(record.logradouro),
  );
}

export function normalizeBrasilApi(data: unknown): CepAddress | null {
  if (!data || typeof data !== "object") return null;
  const record = data as Record<string, unknown>;
  return build(
    text(record.state),
    text(record.city),
    text(record.neighborhood),
    text(record.street),
  );
}
