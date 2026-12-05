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
  /** Plus ran out: lists past the free limits are read-only. */
  restricted: boolean;
  /** The own lists that stay editable while restricted. */
  editableLists: string[];
  /** Live event passes: a list or a secret Santa group out of the limits until `expiresAt`. */
  passes: EventPass[];
};

/** What /plano sells a pass for. */
export type PassTarget = "list" | "santa";
/** Every pass kind: `event` publishes one custom event and is bought from the event's own panel. */
export type PassScope = PassTarget | "event";

export type EventPass = { kind: PassScope; targetId: string; expiresAt: string };

export const PASS_PRICES = {
  list: { kind: "pass_list", cents: 3190, label: "R$ 31,90" },
  santa: { kind: "pass_santa", cents: 1690, label: "R$ 16,90" },
  event: { kind: "pass_event", cents: 1500, label: "R$ 15,00" },
} as const;

/** The live pass of a list, a group or a custom event, if it has one. */
export function passFor(
  info: PlanInfo | null | undefined,
  kind: PassScope,
  targetId: string,
): EventPass | null {
  return info?.passes.find((entry) => entry.kind === kind && entry.targetId === targetId) ?? null;
}

/** A pass is worth offering to a free account once the plans are on, for a target without one. */
export function offerPass(info: PlanInfo | null | undefined, kind: PassTarget, targetId: string) {
  return Boolean(info && info.enforced && info.plan === "free" && !passFor(info, kind, targetId));
}

/** The account menus offer Plus to a free account (legacy ones too) once the plans are on. */
export function offerPlus(info: PlanInfo | null | undefined): boolean {
  return Boolean(info && info.enforced && info.plan === "free");
}

/**
 * What the passes on /plano do for this account: `buy` for a free account once the plans are on
 * (the rule of `offerPass`), `plus` when Plus already lifts the limits, `info` otherwise (the
 * plans are off, or the plan is still loading).
 */
export type PassSaleMode = "buy" | "plus" | "info";

export function passSaleMode(info: PlanInfo | null | undefined): PassSaleMode {
  if (!info) return "info";
  if (info.plan === "plus") return "plus";
  return info.enforced ? "buy" : "info";
}

/** A list or a group as /plano offers it. Lists carry their role; groups are always the organizer's. */
export type PassCandidate = { id: string; name: string; role?: string };

export type PassChoice = { id: string; name: string };

/**
 * What a pass can be bought for: the account's own lists (the API refuses editors and viewers)
 * or its own groups, without the ones that already have a live pass, in name order.
 */
export function passTargets(
  info: PlanInfo | null | undefined,
  kind: PassTarget,
  candidates: readonly PassCandidate[],
): PassChoice[] {
  return candidates
    .filter(
      (entry) => (kind === "santa" || entry.role === "owner") && !passFor(info, kind, entry.id),
    )
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }));
}

export type LivePassRow = {
  kind: PassScope;
  targetId: string;
  expiresAt: string;
  /** The list or group name; a generic label while loading or when it is gone. */
  name: string;
  /** Null while loading and when the list or group no longer exists. */
  href: string | null;
};

const PASS_GENERIC: Record<PassScope, string> = {
  list: "Passe de lista",
  santa: "Passe de amigo secreto",
  event: "Passe de evento",
};

const PASS_GONE: Record<PassTarget, string> = { list: "Lista excluída", santa: "Grupo excluído" };

/**
 * The account's live passes with the name of what they freed. `lists` and `groups` are undefined
 * while loading. The API keeps a pass after its list or group is deleted, so a missing one is named
 * as gone and gets no link.
 */
export function livePassRows(
  info: PlanInfo | null | undefined,
  lists: readonly PassChoice[] | undefined,
  groups: readonly PassChoice[] | undefined,
): LivePassRow[] {
  return (info?.passes ?? []).map((entry) => {
    const base = { kind: entry.kind, targetId: entry.targetId, expiresAt: entry.expiresAt };
    if (entry.kind === "event") {
      // Custom events are named in their own panel; the row links there.
      return {
        ...base,
        name: PASS_GENERIC.event,
        href: `/eventos/${encodeURIComponent(entry.targetId)}`,
      };
    }
    const source = entry.kind === "list" ? lists : groups;
    if (!source) return { ...base, name: PASS_GENERIC[entry.kind], href: null };
    const found = source.find((candidate) => candidate.id === entry.targetId);
    if (!found) return { ...base, name: PASS_GONE[entry.kind], href: null };
    const id = encodeURIComponent(entry.targetId);
    return {
      ...base,
      name: found.name,
      href: entry.kind === "list" ? `/list/${id}` : `/amigo-secreto/${id}`,
    };
  });
}

function parsePasses(value: unknown): EventPass[] {
  if (!Array.isArray(value)) return [];
  const passes: EventPass[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    if (record.kind !== "list" && record.kind !== "santa" && record.kind !== "event") continue;
    if (typeof record.target_id !== "string" || typeof record.expires_at !== "string") continue;
    passes.push({ kind: record.kind, targetId: record.target_id, expiresAt: record.expires_at });
  }
  return passes;
}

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
    restricted: record.restricted === true,
    editableLists: Array.isArray(record.editable_lists)
      ? record.editable_lists.filter((id): id is string => typeof id === "string")
      : [],
    passes: parsePasses(record.passes),
  };
}

/** The editable-lists choice after a click: toggles `id`, never past `max` lists. */
export function toggleEditable(chosen: readonly string[], id: string, max: number): string[] {
  if (chosen.includes(id)) return chosen.filter((entry) => entry !== id);
  if (chosen.length >= max) return [...chosen];
  return [...chosen, id];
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

export type PlusKind = "plus_monthly" | "plus_yearly";

export type PassKind = "pass_list" | "pass_santa" | "pass_event";

export type CheckoutKind = PlusKind | PassKind;

const CHECKOUT_KINDS: readonly string[] = [
  "plus_monthly",
  "plus_yearly",
  "pass_list",
  "pass_santa",
  "pass_event",
];

export type Offer = { kind: CheckoutKind; priceCents: number; interval: string | null };

/** What Stripe sells right now. `available` is false until payments are switched on. */
export type Offers = { available: boolean; offers: Offer[] };

export function parseOffers(value: unknown): Offers {
  if (!value || typeof value !== "object") return { available: false, offers: [] };
  const record = value as Record<string, unknown>;
  const offers: Offer[] = [];
  for (const entry of Array.isArray(record.offers) ? record.offers : []) {
    if (!entry || typeof entry !== "object") continue;
    const offer = entry as Record<string, unknown>;
    if (typeof offer.kind !== "string" || !CHECKOUT_KINDS.includes(offer.kind)) continue;
    if (typeof offer.price_cents !== "number" || offer.price_cents <= 0) continue;
    offers.push({
      kind: offer.kind as CheckoutKind,
      priceCents: offer.price_cents,
      interval: text(offer.interval),
    });
  }
  return { available: record.available === true && offers.length > 0, offers };
}

/** "R$ 11,90" from cents, with a plain space like the fixed labels. */
export function formatCents(cents: number): string {
  const reais = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, "0");
  const grouped = String(reais).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${grouped},${rest}`;
}

/** How a checkout is paid. The monthly plan is card only; the rest also takes Pix. */
export type PaymentMethod = "card" | "pix";

export const DEFAULT_METHOD: PaymentMethod = "card";

/** Days before the end of a Pix year when the site starts announcing it. */
export const PIX_NOTICE_DAYS = 30;

/** `plus_status` of a Plus year paid once by Pix: no subscription, no automatic renewal. */
export const PIX_YEAR_STATUS = "pix_year";

/** The methods offered next to a checkout button, "Cartão" first. */
export function methodsFor(kind: CheckoutKind): PaymentMethod[] {
  return kind === "plus_monthly" ? ["card"] : ["card", "pix"];
}

/** Plus is running on a year paid by Pix. */
export function isPixYear(info: PlanInfo | null | undefined): boolean {
  return Boolean(info && info.plan === "plus" && info.plusStatus === PIX_YEAR_STATUS);
}

/** The end of a Pix year when it is at most `PIX_NOTICE_DAYS` days away, otherwise null. */
export function pixYearEnding(info: PlanInfo | null | undefined, now: Date): Date | null {
  if (!info || !isPixYear(info) || !info.plusUntil) return null;
  const end = new Date(info.plusUntil);
  const left = end.getTime() - now.getTime();
  if (!Number.isFinite(left) || left <= 0) return null;
  return left <= PIX_NOTICE_DAYS * 24 * 60 * 60 * 1000 ? end : null;
}

/**
 * "Gerenciar assinatura" opens Stripe's portal, so it needs a subscription. A Pix year never had
 * one, even after it ran out and the account is free again.
 */
export function canManageSubscription(info: PlanInfo | null | undefined): boolean {
  return Boolean(info?.plusStatus) && info?.plusStatus !== PIX_YEAR_STATUS;
}

/** The answer to "did the payment go through?" after coming back from Stripe. */
export type CheckoutResult = {
  pending: boolean;
  plan: PlanInfo | null;
  /** What was bought. A pass also names the list or group it freed. */
  purchase: "plus" | PassKind;
  targetId: string | null;
  /** The Pix was not paid (the code expired or the payment failed). Nothing was charged. */
  failed: boolean;
  /** How the checkout was paid, when the API says so. */
  method: PaymentMethod | null;
};

export function parseCheckoutResult(value: unknown): CheckoutResult | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.pending !== "boolean") return null;
  const purchase =
    record.purchase === "pass_list" ||
    record.purchase === "pass_santa" ||
    record.purchase === "pass_event"
      ? record.purchase
      : "plus";
  return {
    pending: record.pending,
    plan: parsePlan(record.plan),
    purchase,
    targetId: text(record.target_id),
    failed: record.failed === true,
    method: record.method === "card" || record.method === "pix" ? record.method : null,
  };
}

/** Where "Tentar de novo" goes after an unpaid Pix: the list or group, or the plans page. */
export function retryHref(result: CheckoutResult): string {
  return passTargetHref(result) ?? "/plano";
}

/** Where to go after a pass: the list or the group it freed. */
export function passTargetHref(result: CheckoutResult): string | null {
  if (!result.targetId || !/^[A-Za-z0-9_-]+$/.test(result.targetId)) return null;
  if (result.purchase === "pass_list") return `/list/${result.targetId}`;
  if (result.purchase === "pass_santa") return `/amigo-secreto/${result.targetId}`;
  if (result.purchase === "pass_event") return `/eventos/${result.targetId}`;
  return null;
}

/** Stripe's Checkout session id, as it comes back in `?session_id=`. Anything else is ignored. */
export function checkoutSessionId(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw && /^cs_[A-Za-z0-9_]{1,250}$/.test(raw) ? raw : null;
}

/** Only Stripe's own pages may receive the person. */
export function isStripeUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "checkout.stripe.com" || url.hostname === "billing.stripe.com")
    );
  } catch {
    return false;
  }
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
