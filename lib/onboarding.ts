/**
 * Onboarding: the guided tours (driver.js, see components/onboarding/) and the "Primeiros passos"
 * checklist. Everything is kept in this browser only, per account, so another device shows them
 * again. The rules here are pure so they can be tested without a browser.
 */
import type { ListRole, WishList } from "./domain.ts";

export type OnboardingStorage = Pick<Storage, "getItem" | "setItem">;

export type TourPage = "home" | "list";

export type OnboardingState = {
  /** Tours that already started once; they never start on their own again. */
  toursSeen: TourPage[];
  /** True once any tour was followed to its last step. */
  tourCompleted: boolean;
  /** True once a list this account can edit had categories. */
  categoriesUsed: boolean;
  checklistDismissed: boolean;
};

export const EMPTY_ONBOARDING: OnboardingState = {
  toursSeen: [],
  tourCompleted: false,
  categoriesUsed: false,
  checklistDismissed: false,
};

const KEY_PREFIX = "wishly_onboarding_v1:";

/** Any value turns the tours and the checklist off. The end-to-end suite sets it for every test. */
export const ONBOARDING_DISABLED_KEY = "wishly_onboarding_disabled";

/** Fired on the window after every write, so the components reading the state follow it. */
export const ONBOARDING_EVENT = "wishly-onboarding";

export function onboardingKey(userId: string): string {
  return `${KEY_PREFIX}${userId}`;
}

function isTourPage(value: unknown): value is TourPage {
  return value === "home" || value === "list";
}

/** Reads a stored value; anything malformed or unreadable gives the empty state. */
export function parseOnboarding(raw: string | null): OnboardingState {
  if (!raw) return EMPTY_ONBOARDING;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return EMPTY_ONBOARDING;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return EMPTY_ONBOARDING;
  const record = parsed as Record<string, unknown>;
  const seen = Array.isArray(record.toursSeen) ? record.toursSeen.filter(isTourPage) : [];
  return {
    toursSeen: [...new Set(seen)],
    tourCompleted: record.tourCompleted === true,
    categoriesUsed: record.categoriesUsed === true,
    checklistDismissed: record.checklistDismissed === true,
  };
}

export function readOnboardingRaw(storage: OnboardingStorage, userId: string): string | null {
  try {
    return storage.getItem(onboardingKey(userId));
  } catch {
    return null;
  }
}

export function readOnboarding(storage: OnboardingStorage, userId: string): OnboardingState {
  return parseOnboarding(readOnboardingRaw(storage, userId));
}

export function writeOnboarding(
  storage: OnboardingStorage,
  userId: string,
  state: OnboardingState,
): void {
  try {
    storage.setItem(onboardingKey(userId), JSON.stringify(state));
  } catch {
    // Private mode or a full quota: the tour may show again next time, nothing else breaks.
  }
}

export function isOnboardingDisabled(storage: OnboardingStorage): boolean {
  try {
    return storage.getItem(ONBOARDING_DISABLED_KEY) != null;
  } catch {
    // Storage that cannot be read cannot remember a dismissal either; do not nag on every load.
    return true;
  }
}

export function markTourSeen(state: OnboardingState, page: TourPage): OnboardingState {
  if (state.toursSeen.includes(page)) return state;
  return { ...state, toursSeen: [...state.toursSeen, page] };
}

export function markTourCompleted(state: OnboardingState): OnboardingState {
  return state.tourCompleted ? state : { ...state, tourCompleted: true };
}

export function markCategoriesUsed(state: OnboardingState): OnboardingState {
  return state.categoriesUsed ? state : { ...state, categoriesUsed: true };
}

export function setChecklistDismissed(state: OnboardingState, dismissed: boolean): OnboardingState {
  return state.checklistDismissed === dismissed
    ? state
    : { ...state, checklistDismissed: dismissed };
}

// ---------------------------------------------------------------------------------------------
// Checklist

export type ChecklistId = "create-list" | "add-item" | "categories" | "share" | "tour";

/** What a pending item does when pressed. */
export type ChecklistAction =
  | { kind: "create-list" }
  | { kind: "link"; href: string }
  | { kind: "tour" }
  | { kind: "none"; hint: string };

export type ChecklistItem = {
  id: ChecklistId;
  title: string;
  description: string;
  done: boolean;
  action: ChecklistAction;
};

function canEdit(role: ListRole): boolean {
  return role === "owner" || role === "editor";
}

/** The share link or any member besides the owner counts; `collaborative` is "more than one member". */
function isShared(list: WishList): boolean {
  return Boolean(list.shareToken) || list.collaborative;
}

const NEEDS_LIST = "Crie uma lista primeiro.";

/** The list the API creates with every account (`register_user` in wishly-core-api app/db.py). */
export const DEFAULT_LIST_NAME = "Minha lista";

export function checklistItems(
  lists: readonly WishList[],
  state: OnboardingState,
): ChecklistItem[] {
  const owned = lists.filter((list) => list.role === "owner");
  // Every account starts with "Minha lista", so only a list the person named counts: a new one, or
  // the default one renamed.
  const named = owned.some((list) => list.name.trim() !== DEFAULT_LIST_NAME);
  const editable = lists.filter((list) => canEdit(list.role));
  const firstEditable = editable[0] ?? null;
  const firstOwned = owned[0] ?? null;
  const openList: ChecklistAction = firstEditable
    ? { kind: "link", href: `/list/${firstEditable.id}` }
    : { kind: "none", hint: NEEDS_LIST };
  return [
    {
      id: "create-list",
      title: "Crie sua primeira lista",
      description: "Dê a ela o nome da ocasião: aniversário, casa nova, Natal.",
      done: named,
      action: { kind: "create-list" },
    },
    {
      id: "add-item",
      title: "Adicione um item pelo link",
      description: "Cole o link do produto e o Wishly lê o nome, a foto e o preço.",
      done: editable.some((list) => list.itemCount > 0),
      action: openList,
    },
    {
      id: "categories",
      title: "Organize com categorias",
      description: "Agrupe os itens em categorias e subcategorias.",
      done: state.categoriesUsed,
      action: openList,
    },
    {
      id: "share",
      title: "Compartilhe ou convide alguém",
      description: "Crie um link para quem vai presentear ou convide pessoas para a lista.",
      done: owned.some(isShared),
      action: firstOwned
        ? { kind: "link", href: `/list/${firstOwned.id}/acesso` }
        : { kind: "none", hint: NEEDS_LIST },
    },
    {
      id: "tour",
      title: "Faça o tour",
      description: "Um passeio rápido pelas partes principais do site.",
      done: state.tourCompleted,
      action: { kind: "tour" },
    },
  ];
}

export function checklistProgress(items: readonly ChecklistItem[]): {
  done: number;
  total: number;
} {
  return { done: items.filter((item) => item.done).length, total: items.length };
}

// ---------------------------------------------------------------------------------------------
// Tours

/** Values of the `data-tour` attribute on the elements the tours point at. */
export const TOUR_TARGETS = {
  newList: "new-list",
  lists: "lists",
  gettingStarted: "getting-started",
  account: "account",
  notifications: "notifications",
  newItem: "new-item",
  categories: "categories",
  filters: "filters",
  access: "access",
  listSettings: "list-settings",
} as const;

export type TourTarget = (typeof TOUR_TARGETS)[keyof typeof TOUR_TARGETS];

export type TourStep = {
  /** null: a centered popover with no element behind it. */
  target: TourTarget | null;
  title: string;
  description: string;
};

type Requirement = "any" | "edit" | "owner";

type StepDefinition = TourStep & { requires: Requirement };

export function tourSelector(target: TourTarget): string {
  return `[data-tour="${target}"]`;
}

const HOME_STEPS: StepDefinition[] = [
  {
    target: null,
    title: "Boas-vindas ao Wishly",
    description:
      "Aqui você guarda o que quer ganhar ou comprar, com a foto e o preço lidos da loja. Leva menos de um minuto.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.newList,
    title: "Comece por uma lista",
    description: "Crie uma lista para cada ocasião: aniversário, casa nova, Natal.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.lists,
    title: "Suas listas",
    description:
      "Cada cartão mostra quantos itens a lista tem e quanto falta comprar. Listas compartilhadas com você também aparecem aqui.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.gettingStarted,
    title: "Primeiros passos",
    description:
      "Siga estes passos para conhecer o essencial. Eles se marcam sozinhos conforme você usa.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.notifications,
    title: "Avisos de preço",
    description: "Quando o preço de um item cai, o aviso chega aqui.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.account,
    title: "Sua conta",
    description:
      "Foto, nome, alertas por e-mail e tema ficam em Configurações. Este tour e os primeiros passos também estão aqui.",
    requires: "any",
  },
];

const LIST_STEPS: StepDefinition[] = [
  {
    target: TOUR_TARGETS.newItem,
    title: "Adicione pelo link",
    description:
      "Cole o link de um produto de qualquer loja. O Wishly lê o nome, a foto e o preço sozinho.",
    requires: "edit",
  },
  {
    target: TOUR_TARGETS.categories,
    title: "Organize com categorias",
    description: "Agrupe os itens em categorias e subcategorias, como Cozinha › Eletro.",
    requires: "edit",
  },
  {
    target: TOUR_TARGETS.filters,
    title: "Encontre rápido",
    description:
      "Busque, filtre por prioridade ou categoria, mude a ordem e esconda o que já foi comprado.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.access,
    title: "Compartilhe",
    description:
      "Crie um link público para quem vai presentear, ou convide pessoas para editar ou só ver a lista.",
    requires: "owner",
  },
  {
    target: TOUR_TARGETS.access,
    title: "Quem participa",
    description: "Veja quem tem acesso a esta lista e saia dela quando quiser.",
    requires: "any",
  },
  {
    target: TOUR_TARGETS.listSettings,
    title: "Ajustes da lista",
    description:
      "Renomeie a lista, defina um orçamento e escolha como as reservas de presente aparecem.",
    requires: "owner",
  },
  {
    target: TOUR_TARGETS.notifications,
    title: "Avisos de preço",
    description: "Quando o preço de um item cai, o aviso chega aqui.",
    requires: "any",
  },
];

function allowed(requires: Requirement, role: ListRole): boolean {
  if (requires === "owner") return role === "owner";
  if (requires === "edit") return canEdit(role);
  return true;
}

/**
 * The steps of a tour for this role. The home tour does not depend on a role. On a list, the
 * owner gets the sharing version of the "Acesso" step and everyone else the members version.
 */
export function tourSteps(page: TourPage, role: ListRole = "owner"): TourStep[] {
  const strip = ({ target, title, description }: StepDefinition): TourStep => ({
    target,
    title,
    description,
  });
  if (page === "home") return HOME_STEPS.map(strip);
  const picked = LIST_STEPS.filter((step) => allowed(step.requires, role));
  // Both "Acesso" variants pass for an owner; keep only the first one for each target.
  const seen = new Set<TourTarget>();
  return picked
    .filter((step) => {
      if (!step.target) return true;
      if (seen.has(step.target)) return false;
      seen.add(step.target);
      return true;
    })
    .map(strip);
}
