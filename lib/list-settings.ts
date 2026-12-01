import { parseUserPrice } from "./money.ts";

export const BUDGET_MAX = 100_000_000;
export const BUDGET_CURRENCIES = ["BRL", "USD", "EUR", "GBP"];

const INVALID_BUDGET = "Informe um orçamento válido.";

/** Empty clears the budget; otherwise it must be a number the API accepts (0 to 100 million). */
export function parseBudgetInput(
  text: string,
): { ok: true; value: number | null } | { ok: false; message: string } {
  if (!text.trim()) return { ok: true, value: null };
  const value = parseUserPrice(text);
  if (value == null || value > BUDGET_MAX) return { ok: false, message: INVALID_BUDGET };
  return { ok: true, value: Math.round(value * 100) / 100 };
}

export function budgetInputText(budget: number | null): string {
  return budget == null ? "" : budget.toFixed(2).replace(".", ",");
}

export type ListSettingsBody = {
  budget: number | null;
  budget_currency: string;
  reservations_enabled: boolean;
  show_reservations: boolean;
};

export function buildSettingsBody(input: {
  budgetText: string;
  currency: string;
  reservationsEnabled: boolean;
  showReservations: boolean;
}): { ok: true; body: ListSettingsBody } | { ok: false; message: string } {
  const budget = parseBudgetInput(input.budgetText);
  if (!budget.ok) return budget;
  return {
    ok: true,
    body: {
      budget: budget.value,
      budget_currency: BUDGET_CURRENCIES.includes(input.currency) ? input.currency : "BRL",
      reservations_enabled: input.reservationsEnabled,
      show_reservations: input.showReservations,
    },
  };
}
