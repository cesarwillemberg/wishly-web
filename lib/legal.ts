/**
 * Versions of the legal texts, and the details only the owner can fill in.
 *
 * The API refuses a sign-up that does not carry its own `TERMS_VERSION` and `PRIVACY_VERSION`
 * (`wishly-core-api/app/account_rules.py`), so change both sides together whenever a text changes.
 * Every account keeps the versions it accepted and the time it did.
 */
export const TERMS_VERSION = "2026-12-03";
export const PRIVACY_VERSION = "2026-12-03";
export const LEGAL_UPDATED = "3 de dezembro de 2026";

/** Fill these in, and have the texts reviewed by a lawyer, before the first real sign-up. */
export const LEGAL_DETAILS = {
  controller: "[PREENCHER: nome ou razão social do responsável pelos dados]",
  contactEmail: "[PREENCHER: e-mail de contato e do encarregado de dados]",
  forum: "[PREENCHER: cidade e estado do foro]",
};

export function legalPlaceholders(details = LEGAL_DETAILS): string[] {
  return Object.values(details).filter((value) => value.includes("[PREENCHER"));
}

/**
 * Stops a production build while a placeholder is still in the texts, so a half-written policy is
 * never published. Previews and local runs show the placeholders instead.
 */
export function assertLegalReady(env: string | undefined = process.env.VERCEL_ENV): void {
  if (env !== "production") return;
  const left = legalPlaceholders();
  if (left.length > 0) {
    throw new Error(
      `Termos e Política de Privacidade ainda têm ${left.length} campo(s) [PREENCHER] em lib/legal.ts.`,
    );
  }
}
