/** Wishly plans: the account's plan from the API, usage lines and the prices shown on the site. */

/** The API answers a plan limit with 402 Payment Required and a pt-BR message. */
export const PLAN_LIMIT_STATUS = 402;

export type PlanName = "free" | "plus";

export type PlanLimits = {
  ownLists: number | null;
  sharedLists: number | null;
  memberships: number | null;
  santaGroups: number | null;
  santaPeople: number;
};

export type PlanUsage = {
  ownLists: number;
  sharedLists: number;
  memberships: number;
  santaGroups: number;
};

export type PlanInfo = {
  plan: PlanName;
  /** False until the plans start: nothing is limited yet. */
  enforced: boolean;
  /** An account from before the plans: keeps what it has, never becomes read-only. */
  legacy: boolean;
  plusStatus: string | null;
  plusUntil: string | null;
  limits: PlanLimits;
  usage: PlanUsage;
};

/** Prices charged in Stripe (BRL). The site only shows them; Stripe decides what is charged. */
export const PLUS_PRICES = {
  monthly: { cents: 1190, label: "R$ 11,90", period: "por mês" },
  yearly: { cents: 9190, label: "R$ 91,90", period: "por ano" },
} as const;

/** How much the yearly plan saves against twelve months, rounded down to a whole percent. */
export function yearlySavingsPercent(): number {
  const twelve = PLUS_PRICES.monthly.cents * 12;
  return Math.floor(((twelve - PLUS_PRICES.yearly.cents) / twelve) * 100);
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
}

function limit(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

export function parsePlan(value: unknown): PlanInfo | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const limits = (
    record.limits && typeof record.limits === "object" ? record.limits : {}
  ) as Record<string, unknown>;
  const usage = (record.usage && typeof record.usage === "object" ? record.usage : {}) as Record<
    string,
    unknown
  >;
  return {
    plan: record.plan === "plus" ? "plus" : "free",
    enforced: record.enforced === true,
    legacy: record.legacy === true,
    plusStatus: text(record.plus_status),
    plusUntil: text(record.plus_until),
    limits: {
      ownLists: limit(limits.own_lists),
      sharedLists: limit(limits.shared_lists),
      memberships: limit(limits.memberships),
      santaGroups: limit(limits.santa_groups),
      santaPeople: limit(limits.santa_people) ?? 100,
    },
    usage: {
      ownLists: count(usage.own_lists),
      sharedLists: count(usage.shared_lists),
      memberships: count(usage.memberships),
      santaGroups: count(usage.santa_groups),
    },
  };
}

export type UsageRow = {
  id: keyof PlanUsage;
  label: string;
  used: number;
  limit: number | null;
  /** "1 de 2", or the count alone when there is no limit. */
  value: string;
  /** No room left for one more. */
  full: boolean;
  /** 0 to 1, for a progress bar; 0 without a limit. */
  ratio: number;
};

const LABELS: Record<keyof PlanUsage, string> = {
  ownLists: "Listas suas",
  sharedLists: "Listas compartilhadas",
  memberships: "Listas de outras pessoas",
  santaGroups: "Amigo secreto em andamento",
};

export function usageRows(info: PlanInfo): UsageRow[] {
  return (Object.keys(LABELS) as (keyof PlanUsage)[]).map((id) => {
    const used = info.usage[id];
    const max = info.limits[id];
    return {
      id,
      label: LABELS[id],
      used,
      limit: max,
      value: max === null ? `${used}` : `${used} de ${max}`,
      full: max !== null && used >= max,
      ratio: max === null || max === 0 ? 0 : Math.min(1, used / max),
    };
  });
}

/** The settings page shows the plan once the plans are on, and always to a Plus subscriber. */
export function showPlanSection(info: PlanInfo | null | undefined): boolean {
  return Boolean(info && (info.enforced || info.plan === "plus"));
}

export function planLabel(plan: PlanName): string {
  return plan === "plus" ? "Wishly Plus" : "Plano grátis";
}

/** What each plan includes, in the order the plans page lists it. */
export const PLAN_FEATURES: { label: string; free: string; plus: string }[] = [
  { label: "Listas suas", free: "2", plus: "Sem limite" },
  { label: "Listas compartilhadas", free: "1", plus: "Sem limite" },
  { label: "Participar de listas de outras pessoas", free: "1", plus: "Sem limite" },
  {
    label: "Amigo secreto em andamento",
    free: "1, com até 8 pessoas",
    plus: "Sem limite, até 100 pessoas",
  },
  { label: "Alertas de preço e histórico", free: "Sim", plus: "Sim" },
];
