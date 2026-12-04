/**
 * Onboarding: the guided tours (driver.js, see components/onboarding/) and the "Primeiros passos"
 * checklist. Everything is kept in this browser only, per account, so another device shows them
 * again. The rules here are pure so they can be tested without a browser.
 */
import type { ListRole, WishList } from "./domain.ts";

export type OnboardingStorage = Pick<Storage, "getItem" | "setItem">;

export type TourPage = "home" | "list" | "access";

/** The step-by-step tutorials the checklist starts. */
export type TutorialId = "add-item" | "categories" | "share";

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
  return value === "home" || value === "list" || value === "access";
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
  | { kind: "tutorial"; id: TutorialId; href: string }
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
  const editTutorial = (id: TutorialId): ChecklistAction =>
    firstEditable
      ? { kind: "tutorial", id, href: tutorialHref(id, firstEditable.id) }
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
      action: editTutorial("add-item"),
    },
    {
      id: "categories",
      title: "Organize com categorias",
      description: "Agrupe os itens em categorias e subcategorias.",
      done: state.categoriesUsed,
      action: editTutorial("categories"),
    },
    {
      id: "share",
      title: "Compartilhe ou convide alguém",
      description: "Crie um link para quem vai presentear ou convide pessoas para a lista.",
      done: owned.some(isShared),
      action: firstOwned
        ? { kind: "tutorial", id: "share", href: tutorialHref("share", firstOwned.id) }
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
  itemUrl: "item-url",
  itemCategory: "item-category",
  itemSave: "item-save",
  categoryName: "category-name",
  categoryParent: "category-parent",
  categoryList: "category-list",
  emailInvite: "email-invite",
  roleLinks: "role-links",
  publicShare: "public-share",
  members: "members",
  leave: "leave",
} as const;

export type TourTarget = (typeof TOUR_TARGETS)[keyof typeof TOUR_TARGETS];

/** A dialog a tutorial opens by itself, so a step can point at something inside it. */
export type TourScene = "item-form" | "categories";

export type TourStep = {
  /** null: a centered popover with no element behind it. */
  target: TourTarget | null;
  title: string;
  description: string;
  /**
   * The dialog that must be open while this step shows. A step without one runs with every
   * tutorial dialog closed, so going back and forth between steps opens and closes them. The
   * first step of a tutorial never has one.
   */
  scene?: TourScene;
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
  if (page === "access") return tutorialSteps("share", role);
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

// ---------------------------------------------------------------------------------------------
// Tutorials: the step-by-step guides the checklist starts (and restarts, once done)

/** The page a tutorial runs on. */
export const TUTORIAL_PAGE: Record<TutorialId, TourPage> = {
  "add-item": "list",
  categories: "list",
  share: "access",
};

export function tutorialHref(id: TutorialId, listId: string): string {
  const base = `/list/${listId}`;
  return TUTORIAL_PAGE[id] === "access" ? `${base}/acesso` : base;
}

const ADD_ITEM_STEPS: TourStep[] = [
  {
    target: TOUR_TARGETS.newItem,
    title: "Novo item",
    description:
      "Este botão abre o formulário de item. Vamos olhar o formulário juntos, sem salvar nada.",
  },
  {
    target: TOUR_TARGETS.itemUrl,
    scene: "item-form",
    title: "Link do produto",
    description:
      "Cole aqui o link da loja. Depois de salvar, o Wishly lê o nome, a foto e o preço sozinho. O nome é opcional.",
  },
  {
    target: TOUR_TARGETS.itemCategory,
    scene: "item-form",
    title: "Categoria",
    description:
      "Escolha onde o item fica. Dá para criar uma categoria nova aqui mesmo, em “Nova categoria…”.",
  },
  {
    target: TOUR_TARGETS.itemSave,
    scene: "item-form",
    title: "Adicionar à lista",
    description:
      "Este botão coloca o item na lista, e o nome, a foto e o preço são lidos em segundo plano. Neste tutorial nada é salvo.",
  },
];

const CATEGORY_STEPS: TourStep[] = [
  {
    target: TOUR_TARGETS.categories,
    title: "Categorias",
    description: "Este botão abre o gerenciador de categorias.",
  },
  {
    target: TOUR_TARGETS.categoryName,
    scene: "categories",
    title: "Nova categoria",
    description: "Digite um nome, como Cozinha, e crie a categoria.",
  },
  {
    target: TOUR_TARGETS.categoryParent,
    scene: "categories",
    title: "Dentro de",
    description:
      "Escolha uma categoria para criar uma subcategoria, como Cozinha › Eletro. Deixe em branco para criar no nível principal.",
  },
  {
    target: TOUR_TARGETS.categoryList,
    scene: "categories",
    title: "Suas categorias",
    description:
      "Elas aparecem aqui. Em cada uma você sobe, desce, edita o nome ou a categoria pai, ou exclui. Os itens de uma categoria excluída ficam sem categoria.",
  },
  {
    target: TOUR_TARGETS.filters,
    title: "Filtrar por categoria",
    description:
      "Na lista, o menu “Filtrar categorias” mostra só os itens das categorias que você marcar.",
  },
];

const SHARE_OWNER_STEPS: TourStep[] = [
  {
    target: TOUR_TARGETS.emailInvite,
    title: "Convidar por e-mail",
    description:
      "Digite o e-mail e escolha se a pessoa pode editar ou só ver. Quem já tem conta recebe acesso na hora; as outras recebem um convite.",
  },
  {
    target: TOUR_TARGETS.roleLinks,
    title: "Links de convite",
    description:
      "Crie um link para quem pode editar e outro para quem só pode ver. Quem abrir o link e entrar na conta passa a participar da lista.",
  },
  {
    target: TOUR_TARGETS.publicShare,
    title: "Compartilhamento público",
    description:
      "Quem tiver este link vê os itens e pode reservar presentes, sem precisar de conta. Você renova ou desativa o link quando quiser.",
  },
];

const SHARE_MEMBER_STEPS: TourStep[] = [
  {
    target: TOUR_TARGETS.members,
    title: "Participantes",
    description: "Veja quem tem acesso a esta lista e o que cada pessoa pode fazer.",
  },
  {
    target: TOUR_TARGETS.leave,
    title: "Sair da lista",
    description: "Se não quiser mais participar, saia por aqui. Você perde o acesso à lista.",
  },
];

/**
 * The steps of a tutorial for this role: empty when the role cannot do what it teaches (a viewer
 * has no item form). Sharing has an owner version and a version for everyone else.
 */
export function tutorialSteps(id: TutorialId, role: ListRole = "owner"): TourStep[] {
  if (id === "add-item") return canEdit(role) ? ADD_ITEM_STEPS : [];
  if (id === "categories") return canEdit(role) ? CATEGORY_STEPS : [];
  return role === "owner" ? SHARE_OWNER_STEPS : SHARE_MEMBER_STEPS;
}
