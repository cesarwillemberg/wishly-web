"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Menu, PackageOpen, PanelLeftOpen, Plus, Settings2, Tags, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { CategoryFilter } from "@/components/lists/category-filter";
import { ItemGroups, preloadSortableGrid } from "@/components/lists/item-groups";
import {
  CategoryManager,
  ItemForm,
  ListSettingsDialog,
  PriceHistoryDialog,
  preloadCategoryManager,
  preloadItemForm,
  preloadListSettings,
} from "@/components/lists/lazy-dialogs";
import { NotificationsBell } from "@/components/notifications-bell";
import { useOnboarding, usePageTour } from "@/components/onboarding/onboarding-provider";
import { EventPass } from "@/components/plans/event-pass";
import { PlanLimitNotice } from "@/components/plans/plan-limit";
import { ListSidebar } from "@/components/lists/sidebar";
import { MobileSidebar } from "@/components/lists/mobile-sidebar";
import { exitCard, restoreCard } from "@/components/motion/card-motion";
import { CountUp } from "@/components/motion/count-up";
import { useOnChange } from "@/components/motion/feedback";
import { play } from "@/components/motion/gsap";
import { useLingering } from "@/components/motion/use-presence";
import { setSidebarCollapsed } from "@/lib/sidebar";
import { pageFrame } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { ItemGridSkeleton } from "@/components/lists/skeletons";
import {
  arrangeItems,
  buildGroups,
  canReorder,
  idsAfterMove,
  isSortKey,
  SORTS,
  type SortKey,
} from "@/lib/arrange";
import {
  ApiError,
  deleteItem,
  fetchLists,
  fetchSnapshot,
  refreshItem,
  releaseItemReservation,
  reserveItem,
  reorderItems,
  updateItem,
} from "@/lib/client-api";
import { pruneCategoryFilter } from "@/lib/categories";
import {
  canEditRole,
  isOwnerRole,
  snapshotTotals,
  type ListSnapshot,
  type WishCategory,
  type WishItem,
} from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import { DURATION } from "@/lib/motion";
import { TOUR_TARGETS } from "@/lib/onboarding";
import { pendingPollInterval, type PendingPollClock } from "@/lib/scrape";

function useSavedSort(listId: string): [SortKey, (value: SortKey) => void] {
  const sort = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("wishly-sort", onChange);
      return () => window.removeEventListener("wishly-sort", onChange);
    },
    () => {
      const saved = localStorage.getItem(`wishly_sort_${listId}`);
      return isSortKey(saved) ? saved : "manual";
    },
    () => "manual" as SortKey,
  );
  const setSort = (value: SortKey) => {
    localStorage.setItem(`wishly_sort_${listId}`, value);
    window.dispatchEvent(new Event("wishly-sort"));
  };
  return [sort, setSort];
}

export function ListDetail({ listId }: { listId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists });
  const pendingClock = useRef<PendingPollClock>(null);
  const snapshot = useQuery({
    queryKey: ["list", listId],
    queryFn: () => fetchSnapshot(listId),
    refetchInterval: (query) =>
      pendingPollInterval(query.state.data?.items ?? [], pendingClock, Date.now()),
  });

  const [query, setQuery] = useState("");
  const [priority, setPriority] = useState("todas");
  const [hidePurchased, setHidePurchased] = useState(false);
  const [pickedCategories, setPickedCategories] = useState<ReadonlySet<string>>(() => new Set());
  const [sort, setSort] = useSavedSort(listId);
  const [drawer, setDrawer] = useState(false);
  const [editor, setEditor] = useState<{ item: WishItem | null; categoryId: string | null } | null>(
    null,
  );
  const [pendingDelete, setPendingDelete] = useState<WishItem | null>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyItem, setHistoryItem] = useState<WishItem | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const list = snapshot.data?.list ?? lists.data?.find((entry) => entry.id === listId) ?? null;
  // Until one of the two answers, the role is unknown: placeholders hold the places of the buttons
  // that depend on it, so they do not pop in later.
  const roleUnknown = !list && (snapshot.isPending || lists.isPending);
  // Plus ran out and this list is past the free limits: everyone sees it, nobody changes it.
  const readOnly = list ? !list.writable : false;
  const canEdit = canEditRole(list?.role ?? "viewer") && !readOnly;
  // Start downloading drag and drop while the items load; viewers never need it.
  useEffect(() => {
    if (canEdit) preloadSortableGrid();
  }, [canEdit]);
  const items = useMemo(() => snapshot.data?.items ?? [], [snapshot.data]);
  const categories = useMemo(() => snapshot.data?.categories ?? [], [snapshot.data]);
  // The field follows every key press; the filtering of a long list may lag a frame behind it.
  const deferredQuery = useDeferredValue(query);
  const arranged = useMemo(
    () => arrangeItems(items, { query: deferredQuery, priority, sort, hidePurchased }),
    [items, deferredQuery, priority, sort, hidePurchased],
  );
  // A ticked category that was deleted meanwhile no longer narrows the list.
  const categoryFilter = useMemo(
    () => pruneCategoryFilter(categories, pickedCategories),
    [categories, pickedCategories],
  );
  const groups = useMemo(
    () => buildGroups(categories, arranged, categoryFilter),
    [categories, arranged, categoryFilter],
  );
  const reorderOk = canReorder({ canEdit, sort, query, priority, hidePurchased });
  const totals = snapshotTotals(items);
  // Dialogs the page mounts only while open stay a moment longer to animate out.
  const settingsDialog = useLingering(settingsOpen ? list : null);
  const historyDialog = useLingering(historyItem);
  const categoriesDialog = useLingering(categoriesOpen ? true : null);

  // The list tour waits for the role (it decides the steps) and for every dialog and drawer to close.
  usePageTour(
    "list",
    list?.role ?? null,
    Boolean(list) &&
      snapshot.isSuccess &&
      !drawer &&
      editor == null &&
      pendingDelete == null &&
      !categoriesOpen &&
      !settingsOpen &&
      historyItem == null,
  );
  const { markCategoriesUsed, registerControls } = useOnboarding();
  // The tutorials open and close these two dialogs by themselves.
  useEffect(
    () =>
      registerControls({
        openItemForm: () => {
          preloadItemForm();
          setEditor({ item: null, categoryId: null });
        },
        closeItemForm: () => setEditor(null),
        openCategories: () => {
          preloadCategoryManager();
          setCategoriesOpen(true);
        },
        closeCategories: () => setCategoriesOpen(false),
      }),
    [registerControls],
  );
  const hasCategories = categories.length > 0;
  useEffect(() => {
    if (canEdit && hasCategories) markCategoriesUsed();
  }, [canEdit, hasCategories, markCategoriesUsed]);

  function rememberSort(value: SortKey) {
    setSort(value);
  }

  const refreshBoard = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["list", listId] }),
      queryClient.invalidateQueries({ queryKey: ["lists"] }),
    ]);
  }, [queryClient, listId]);

  const removeItem = useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: async (_result, id) => {
      setPendingDelete(null);
      // The card fades out first; the refresh then removes it and its neighbours close the gap.
      await exitCard(id);
      await refreshBoard();
      // Still listed (the refresh failed): show it again.
      const fresh = queryClient.getQueryData<ListSnapshot>(["list", listId]);
      if (fresh?.items.some((item) => item.id === id)) restoreCard(id);
    },
    onError: (reason) =>
      setError(reason instanceof ApiError ? reason.message : "Não foi possível excluir."),
  });

  // These go to every card through ItemGroups, so they must keep the same identity between renders.
  const togglePurchased = useCallback(
    async (item: WishItem) => {
      setBusyId(item.id);
      setError(null);
      try {
        await updateItem(item.id, { purchased: !item.purchased });
        await refreshBoard();
      } catch (reason) {
        setError(reason instanceof ApiError ? reason.message : "Não foi possível atualizar.");
      } finally {
        setBusyId(null);
      }
    },
    [refreshBoard],
  );

  const retry = useCallback(
    async (item: WishItem) => {
      setBusyId(item.id);
      setError(null);
      try {
        await refreshItem(item.id);
        await refreshBoard();
      } catch (reason) {
        setError(reason instanceof ApiError ? reason.message : "Não foi possível atualizar.");
      } finally {
        setBusyId(null);
      }
    },
    [refreshBoard],
  );

  const changeReservation = useCallback(
    async (item: WishItem, reserve: boolean) => {
      setBusyId(item.id);
      setError(null);
      try {
        if (reserve) await reserveItem(item.id);
        else await releaseItemReservation(item.id);
        await refreshBoard();
      } catch (reason) {
        setError(
          reason instanceof ApiError
            ? reason.message
            : reserve
              ? "Não foi possível reservar."
              : "Não foi possível desmarcar.",
        );
        await refreshBoard();
      } finally {
        setBusyId(null);
      }
    },
    [refreshBoard],
  );

  const editItem = useCallback(
    (item: WishItem) => setEditor({ item, categoryId: item.categoryId }),
    [],
  );
  const onRefreshItem = useCallback((item: WishItem) => void retry(item), [retry]);
  const onTogglePurchased = useCallback(
    (item: WishItem) => void togglePurchased(item),
    [togglePurchased],
  );
  const onReserveItem = useCallback(
    (item: WishItem) => void changeReservation(item, true),
    [changeReservation],
  );
  const onUnreserveItem = useCallback(
    (item: WishItem) => void changeReservation(item, false),
    [changeReservation],
  );

  const move = useCallback(
    async (categoryId: string | null, oldIndex: number, newIndex: number) => {
      const ids = idsAfterMove(items, categories, categoryId, oldIndex, newIndex);
      if (!ids) return;
      const rank = new Map(ids.map((id, index) => [id, index]));
      queryClient.setQueryData(["list", listId], (current: ListSnapshot | undefined) =>
        current
          ? {
              ...current,
              items: current.items.map((item) => ({
                ...item,
                position: rank.get(item.id) ?? item.position,
              })),
            }
          : current,
      );
      try {
        await reorderItems(listId, ids);
      } catch (reason) {
        setError(reason instanceof ApiError ? reason.message : "Não foi possível reordenar.");
        await refreshBoard();
      }
    },
    [items, categories, queryClient, listId, refreshBoard],
  );
  const onReorder = useCallback(
    (categoryId: string | null, oldIndex: number, newIndex: number) =>
      void move(categoryId, oldIndex, newIndex),
    [move],
  );
  const onAddInCategory = useCallback(
    (categoryId: string | null) => setEditor({ item: null, categoryId }),
    [],
  );

  const sidebar = (
    <ListSidebar
      lists={lists.data ?? []}
      loading={lists.isPending}
      currentId={listId}
      onClose={() => setDrawer(false)}
      onCollapse={() => setSidebarCollapsed(true)}
      onCreated={async (created) => {
        await queryClient.invalidateQueries({ queryKey: ["lists"] });
        router.push(`/list/${created.id}`);
      }}
    />
  );

  // Both are `relative` so absolute pieces inside them (the cards' `sr-only` texts, for one) are
  // placed against this page, not the document: otherwise they grow the document below the
  // fixed-height page and it scrolls on its own.
  return (
    <div className="relative flex h-dvh overflow-hidden bg-paper text-ink">
      <div className="sidebar-wide hidden h-full w-[280px] shrink-0 lg:block">{sidebar}</div>
      <MobileSidebar open={drawer} onClose={() => setDrawer(false)}>
        {sidebar}
      </MobileSidebar>
      <div data-scroll-lock className="relative flex min-w-0 flex-1 flex-col overflow-y-auto">
        <header className={`${pageFrame} bg-paper pt-[env(safe-area-inset-top)]`}>
          <div className="flex min-h-16 flex-wrap items-center gap-2 sm:flex-nowrap">
            <button
              type="button"
              aria-label="Listas"
              className="grid size-12 shrink-0 place-items-center lg:hidden"
              onClick={() => setDrawer(true)}
            >
              <Menu className="size-5" />
            </button>
            <button
              type="button"
              aria-label="Mostrar barra lateral"
              title="Mostrar barra lateral"
              className="sidebar-expand hidden size-12 shrink-0 cursor-pointer place-items-center"
              onClick={() => setSidebarCollapsed(false)}
            >
              <PanelLeftOpen className="size-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-2xl leading-none font-semibold">
                {list?.name ??
                  (roleUnknown ? <Skeleton className="h-6 w-48 max-w-full" /> : "Lista")}
              </h1>
              {list && list.role !== "owner" ? (
                <p className="mt-1 truncate text-xs font-bold text-muted">
                  {list.role === "editor" ? "Pode editar" : "Só pode ver"}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2 max-sm:order-3 max-sm:basis-full max-sm:pb-2">
              {roleUnknown ? (
                <div aria-hidden className="loading-in flex shrink-0 items-center gap-2">
                  <Skeleton className="h-10 w-10 sm:w-32" />
                  <Skeleton className="h-10 w-32" />
                </div>
              ) : canEdit ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="px-2.5 sm:px-3"
                    aria-label="Categorias"
                    title="Categorias"
                    data-tour={TOUR_TARGETS.categories}
                    onPointerEnter={preloadCategoryManager}
                    onFocus={preloadCategoryManager}
                    onClick={() => setCategoriesOpen(true)}
                  >
                    <Tags />
                    <span className="hidden sm:inline">Categorias</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    data-tour={TOUR_TARGETS.newItem}
                    onPointerEnter={preloadItemForm}
                    onFocus={preloadItemForm}
                    onClick={() => setEditor({ item: null, categoryId: null })}
                  >
                    <Plus />
                    Novo item
                  </Button>
                </div>
              ) : null}
              <Button
                asChild
                size="sm"
                variant="ghost"
                className="px-2.5 sm:px-3"
                aria-label="Gerenciar acesso"
                title="Gerenciar acesso"
                data-tour={TOUR_TARGETS.access}
              >
                <Link href={`/list/${listId}/acesso`}>
                  <Users />
                  <span className="hidden sm:inline">Acesso</span>
                </Link>
              </Button>
              {roleUnknown ? (
                <Skeleton className="loading-in h-10 w-10 sm:w-28" />
              ) : list && isOwnerRole(list.role) && !readOnly ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="px-2.5 sm:px-3"
                  aria-label="Ajustes da lista"
                  title="Ajustes da lista"
                  data-tour={TOUR_TARGETS.listSettings}
                  onPointerEnter={preloadListSettings}
                  onFocus={preloadListSettings}
                  onClick={() => setSettingsOpen(true)}
                >
                  <Settings2 />
                  <span className="hidden sm:inline">Ajustes</span>
                </Button>
              ) : null}
            </div>
            <div className="shrink-0 max-sm:order-2">
              <NotificationsBell tone="paper" />
            </div>
          </div>
        </header>
        <main className={`${pageFrame} flex-1 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]`}>
          {readOnly ? (
            <PlanLimitNotice
              live="status"
              className="mb-4"
              message={
                list?.role === "owner"
                  ? "Esta lista está só para leitura no plano grátis. Escolha nas configurações quais listas continuam editáveis, exclua outra lista ou conheça o Wishly Plus."
                  : "Esta lista está só para leitura no plano grátis. Saia de outra lista de outra pessoa ou conheça o Wishly Plus."
              }
              extra={
                list?.role === "owner"
                  ? { href: "/configuracoes#plano", label: "Escolher listas" }
                  : null
              }
            />
          ) : null}
          {readOnly && list?.role === "owner" ? (
            <EventPass kind="list" targetId={list.id} className="mb-4" />
          ) : null}
          {snapshot.isPending ? (
            <div aria-hidden className="loading-in">
              <Skeleton className="h-5 w-24 rounded" />
              <Skeleton className="mt-1 h-9 w-40" />
            </div>
          ) : (
            <Totals
              totals={totals}
              budget={list?.budget ?? null}
              budgetCurrency={list?.budgetCurrency ?? null}
            />
          )}
          <Filters
            query={query}
            sort={sort}
            priority={priority}
            hidePurchased={hidePurchased}
            categories={categories}
            categoryFilter={categoryFilter}
            onQuery={setQuery}
            onSort={rememberSort}
            onPriority={setPriority}
            onHide={setHidePurchased}
            onCategory={setPickedCategories}
          />
          {error ? <p className="mb-3 text-danger">{error}</p> : null}
          {snapshot.isPending ? <ItemGridSkeleton /> : null}
          {snapshot.isError ? (
            <LoadError
              message={
                snapshot.error instanceof ApiError
                  ? snapshot.error.message
                  : "Não foi possível carregar os itens."
              }
              onRetry={() => snapshot.refetch()}
            />
          ) : null}
          {snapshot.data && items.length === 0 ? (
            <div className="mt-6 flex flex-col items-center gap-3 rounded-3xl bg-cream px-6 py-10 text-center">
              <span
                aria-hidden="true"
                className="flex size-14 items-center justify-center rounded-full bg-paper text-muted"
              >
                <PackageOpen className="size-7" strokeWidth={1.5} />
              </span>
              <p className="font-semibold">Nenhum item ainda</p>
              {canEdit ? (
                <p className="max-w-sm text-muted">Cole o link de um produto para começar.</p>
              ) : null}
            </div>
          ) : null}
          {snapshot.data && items.length > 0 ? (
            <ItemGroups
              groups={groups}
              canEdit={canEdit}
              canDrag={reorderOk}
              reorderHint={
                sort === "manual"
                  ? null
                  : "A ordenação manual está desligada. Escolha Manual para arrastar os cards."
              }
              busyId={busyId}
              onAddInCategory={canEdit ? onAddInCategory : null}
              onEdit={editItem}
              onDelete={setPendingDelete}
              onRefresh={onRefreshItem}
              onTogglePurchased={onTogglePurchased}
              onReserve={onReserveItem}
              onUnreserve={onUnreserveItem}
              onHistory={setHistoryItem}
              onReorder={onReorder}
            />
          ) : null}
        </main>
      </div>
      {settingsDialog.value ? (
        <ListSettingsDialog
          list={settingsDialog.value}
          open={settingsDialog.open}
          onClose={() => setSettingsOpen(false)}
          onSaved={refreshBoard}
          onExited={settingsDialog.onExited}
        />
      ) : null}
      {historyDialog.value ? (
        <PriceHistoryDialog
          item={historyDialog.value}
          open={historyDialog.open}
          onClose={() => setHistoryItem(null)}
          onExited={historyDialog.onExited}
        />
      ) : null}
      <Modal
        open={editor != null}
        title={editor?.item ? "Editar item" : "Novo item"}
        onClose={() => setEditor(null)}
        framed={false}
      >
        {editor ? (
          <ItemForm
            key={editor.item?.id ?? `new-${editor.categoryId ?? ""}`}
            listId={listId}
            item={editor.item}
            categories={categories}
            initialCategoryId={editor.categoryId}
            onClose={() => setEditor(null)}
            onCategory={() => void refreshBoard()}
            onSaved={() => {
              setEditor(null);
              void refreshBoard();
            }}
          />
        ) : null}
      </Modal>
      <Modal
        open={pendingDelete != null}
        title="Excluir item"
        onClose={() => setPendingDelete(null)}
      >
        <h2 className="font-display text-2xl font-semibold">Excluir este item?</h2>
        <p className="mt-2 text-muted">{pendingDelete?.name}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setPendingDelete(null)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="bg-danger"
            disabled={removeItem.isPending}
            onClick={() => pendingDelete && removeItem.mutate(pendingDelete.id)}
          >
            Excluir
          </Button>
        </div>
      </Modal>
      {categoriesDialog.value ? (
        <CategoryManager
          open={categoriesDialog.open}
          listId={listId}
          categories={categories}
          onClose={() => setCategoriesOpen(false)}
          onChanged={() => void refreshBoard()}
          onExited={categoriesDialog.onExited}
        />
      ) : null}
    </div>
  );
}

function Totals({
  totals,
  budget,
  budgetCurrency,
}: {
  totals: ReturnType<typeof snapshotTotals>;
  budget: number | null;
  budgetCurrency: string | null;
}) {
  const bought = totals.bought[0]?.amount ?? 0;
  return (
    <div className="flex flex-wrap items-end gap-x-10 gap-y-3">
      <div>
        <p className="text-sm font-semibold text-muted">Falta comprar</p>
        {totals.pending.length === 0 ? (
          <p className="mt-1 text-lg font-semibold text-forest">
            {totals.bought.length === 0 ? "Sem preços para somar" : "Nada pendente"}
          </p>
        ) : (
          totals.pending.map((total) => (
            <CountUp
              key={total.currency || "plain"}
              amount={total.amount}
              currency={total.currency}
              className="font-display text-3xl leading-[1.15] text-forest"
            />
          ))
        )}
      </div>
      {totals.bought.length > 0 ? (
        <div>
          <p className="text-sm font-semibold text-muted">Já comprado</p>
          {totals.bought.map((total) => (
            <CountUp
              key={`bought-${total.currency}`}
              amount={total.amount}
              currency={total.currency}
              className="font-display text-xl leading-[1.3] text-muted line-through"
            />
          ))}
        </div>
      ) : null}
      {budget != null && budget > 0 ? (
        <div className="min-w-48 max-w-xs flex-1">
          <p className="text-sm font-semibold text-muted">Orçamento</p>
          <BudgetBar ratio={Math.min(1, bought / budget)} />
          <p className="mt-1 text-xs text-muted">
            Comprado de {formatMoney(budget, budgetCurrency)}
          </p>
        </div>
      ) : null}
    </div>
  );
}

/** How much of the budget is spent. The fill is scaled (not resized), and grows to a new share. */
function BudgetBar({ ratio }: { ratio: number }) {
  const fill = useRef<HTMLDivElement>(null);
  useOnChange(ratio, (before) => {
    play(
      fill.current,
      { scaleX: before },
      { scaleX: ratio, duration: DURATION.count, ease: "power2.out" },
      fill.current,
    );
  });
  return (
    <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
      <div
        ref={fill}
        data-motion="budget"
        className="h-full origin-left bg-forest"
        style={{ transform: `scaleX(${ratio})` }}
      />
    </div>
  );
}

function Filters(props: {
  query: string;
  sort: SortKey;
  priority: string;
  hidePurchased: boolean;
  categories: WishCategory[];
  categoryFilter: ReadonlySet<string>;
  onQuery: (value: string) => void;
  onSort: (value: SortKey) => void;
  onPriority: (value: string) => void;
  onHide: (value: boolean) => void;
  onCategory: (value: Set<string>) => void;
}) {
  const priorities = [
    { value: "todas", label: "Todas" },
    { value: "muito", label: "Quero muito" },
    { value: "quero", label: "Quero" },
    { value: "talvez", label: "Talvez" },
  ];
  return (
    <div className="mt-4" data-tour={TOUR_TARGETS.filters}>
      {/* The selects and the switch wrap together below the search when the row gets narrow. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Input
          value={props.query}
          placeholder="Buscar nome, loja ou nota"
          onChange={(event) => props.onQuery(event.target.value)}
          className="sm:w-auto sm:min-w-64 sm:flex-1"
        />
        <div className="flex flex-col gap-2 sm:ml-auto sm:flex-row sm:items-center">
          <FilterSelect
            label="Prioridade"
            value={props.priority}
            options={priorities}
            onChange={props.onPriority}
          />
          <FilterSelect
            label="Ordenação"
            value={props.sort}
            options={SORTS}
            onChange={(value) => props.onSort(value as SortKey)}
          />
          <HideSwitch checked={props.hidePurchased} onChange={props.onHide} />
        </div>
      </div>
      {props.categories.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategoryFilter
            categories={props.categories}
            selected={props.categoryFilter}
            onChange={props.onCategory}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Same look as the switches in the list and account settings. */
function HideSwitch({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex h-10 shrink-0 items-center justify-between gap-3 sm:h-12 sm:pl-1">
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="cursor-pointer text-sm font-semibold whitespace-nowrap text-ink"
      >
        Ocultar comprados
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none ${checked ? "bg-accent" : "bg-control"}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`}
        />
      </button>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-12 rounded-lg border border-control bg-surface px-3 text-ink"
    >
      {options.map((entry) => (
        <option key={entry.value} value={entry.value}>
          {entry.label}
        </option>
      ))}
    </select>
  );
}
