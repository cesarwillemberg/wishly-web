"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Menu, Plus, Settings2, Tags, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";

import { CategoryFilter } from "@/components/lists/category-filter";
import { ItemForm } from "@/components/lists/item-form";
import { ItemGroups } from "@/components/lists/item-groups";
import { ListSettingsDialog } from "@/components/lists/list-settings-dialog";
import { PriceHistoryDialog } from "@/components/lists/price-history-dialog";
import { NotificationsBell } from "@/components/notifications-bell";
import { ListSidebar } from "@/components/lists/sidebar";
import { pageFrame } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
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
  deleteCategory,
  deleteItem,
  fetchLists,
  fetchSnapshot,
  refreshItem,
  releaseItemReservation,
  reserveItem,
  createCategory,
  reorderCategories,
  reorderItems,
  updateCategory,
  updateItem,
} from "@/lib/client-api";
import {
  categoryPath,
  flattenCategories,
  indentedName,
  parentOptions,
  pruneCategoryFilter,
  siblingIdsAfterStep,
  siblingsOf,
  type FlatCategory,
} from "@/lib/categories";
import {
  canEditRole,
  isOwnerRole,
  snapshotTotals,
  type WishCategory,
  type WishItem,
} from "@/lib/domain";
import { formatMoney } from "@/lib/money";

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
  const pendingSince = useRef<number | null>(null);
  const snapshot = useQuery({
    queryKey: ["list", listId],
    queryFn: () => fetchSnapshot(listId),
    refetchInterval: (query) => {
      const items = query.state.data?.items ?? [];
      const pending = items.some((item) => item.status === "pending");
      if (!pending) {
        pendingSince.current = null;
        return false;
      }
      pendingSince.current ??= Date.now();
      if (Date.now() - pendingSince.current > 30_000) return false;
      return 2000;
    },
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
  const canEdit = canEditRole(list?.role ?? "viewer");
  const items = useMemo(() => snapshot.data?.items ?? [], [snapshot.data]);
  const categories = useMemo(() => snapshot.data?.categories ?? [], [snapshot.data]);
  const arranged = useMemo(
    () => arrangeItems(items, { query, priority, sort, hidePurchased }),
    [items, query, priority, sort, hidePurchased],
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

  function rememberSort(value: SortKey) {
    setSort(value);
  }

  async function refreshBoard() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["list", listId] }),
      queryClient.invalidateQueries({ queryKey: ["lists"] }),
    ]);
  }

  const removeItem = useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: async () => {
      setPendingDelete(null);
      await refreshBoard();
    },
    onError: (reason) =>
      setError(reason instanceof ApiError ? reason.message : "Não foi possível excluir."),
  });

  async function togglePurchased(item: WishItem) {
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
  }

  async function retry(item: WishItem) {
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
  }

  async function changeReservation(item: WishItem, reserve: boolean) {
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
  }

  async function move(categoryId: string | null, oldIndex: number, newIndex: number) {
    const ids = idsAfterMove(items, categories, categoryId, oldIndex, newIndex);
    if (!ids) return;
    const rank = new Map(ids.map((id, index) => [id, index]));
    queryClient.setQueryData(["list", listId], (current: typeof snapshot.data) =>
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
  }

  const sidebar = (
    <ListSidebar
      lists={lists.data ?? []}
      currentId={listId}
      onClose={() => setDrawer(false)}
      onCreated={async (created) => {
        await queryClient.invalidateQueries({ queryKey: ["lists"] });
        router.push(`/list/${created.id}`);
      }}
    />
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-paper text-ink">
      <div className="hidden h-full w-[280px] shrink-0 lg:block">{sidebar}</div>
      {drawer ? (
        <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-[rgb(26_20_16/0.45)]" />
          <div
            className="absolute inset-y-0 left-0 w-[min(100%,320px)]"
            onClick={(event) => event.stopPropagation()}
          >
            {sidebar}
          </div>
        </div>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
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
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-2xl leading-none font-semibold">
                {list?.name ?? "Lista"}
              </h1>
              {list && list.role !== "owner" ? (
                <p className="mt-1 truncate text-xs font-bold text-muted">
                  {list.role === "editor" ? "Pode editar" : "Só pode ver"}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2 max-sm:order-3 max-sm:basis-full max-sm:pb-2">
              {canEdit ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="px-2.5 sm:px-3"
                    aria-label="Categorias"
                    title="Categorias"
                    onClick={() => setCategoriesOpen(true)}
                  >
                    <Tags />
                    <span className="hidden sm:inline">Categorias</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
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
              >
                <Link href={`/list/${listId}/acesso`}>
                  <Users />
                  <span className="hidden sm:inline">Acesso</span>
                </Link>
              </Button>
              {list && isOwnerRole(list.role) ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="px-2.5 sm:px-3"
                  aria-label="Ajustes da lista"
                  title="Ajustes da lista"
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
          <Totals
            totals={totals}
            budget={list?.budget ?? null}
            budgetCurrency={list?.budgetCurrency ?? null}
          />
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
          {snapshot.isPending ? (
            <p className="text-muted">
              Abrindo a lista… Se o servidor estiver acordando, pode levar cerca de um minuto.
            </p>
          ) : null}
          {snapshot.isError ? (
            <div>
              <p className="text-danger">
                {snapshot.error instanceof ApiError
                  ? snapshot.error.message
                  : "Não foi possível carregar os itens."}
              </p>
              <Button
                type="button"
                className="mt-3"
                variant="ghost"
                onClick={() => snapshot.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          ) : null}
          {snapshot.data && items.length === 0 ? (
            <p className="rounded-3xl bg-cream p-5 text-muted">
              Nenhum item ainda. {canEdit ? "Cole o link de um produto para começar." : ""}
            </p>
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
              onAddInCategory={
                canEdit ? (categoryId) => setEditor({ item: null, categoryId }) : null
              }
              onEdit={(item) => setEditor({ item, categoryId: item.categoryId })}
              onDelete={setPendingDelete}
              onRefresh={(item) => void retry(item)}
              onTogglePurchased={(item) => void togglePurchased(item)}
              onReserve={(item) => void changeReservation(item, true)}
              onUnreserve={(item) => void changeReservation(item, false)}
              onHistory={setHistoryItem}
              onReorder={(categoryId, oldIndex, newIndex) =>
                void move(categoryId, oldIndex, newIndex)
              }
            />
          ) : null}
        </main>
      </div>
      {settingsOpen && list ? (
        <ListSettingsDialog
          list={list}
          onClose={() => setSettingsOpen(false)}
          onSaved={refreshBoard}
        />
      ) : null}
      {historyItem ? (
        <PriceHistoryDialog item={historyItem} onClose={() => setHistoryItem(null)} />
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
      <CategoryManager
        open={categoriesOpen}
        listId={listId}
        categories={categories}
        onClose={() => setCategoriesOpen(false)}
        onChanged={() => void refreshBoard()}
      />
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
            <p
              key={total.currency || "plain"}
              className="font-display text-3xl leading-[1.15] text-forest"
            >
              {formatMoney(total.amount, total.currency)}
            </p>
          ))
        )}
      </div>
      {totals.bought.length > 0 ? (
        <div>
          <p className="text-sm font-semibold text-muted">Já comprado</p>
          {totals.bought.map((total) => (
            <p
              key={`bought-${total.currency}`}
              className="font-display text-xl leading-[1.3] text-muted line-through"
            >
              {formatMoney(total.amount, total.currency)}
            </p>
          ))}
        </div>
      ) : null}
      {budget != null && budget > 0 ? (
        <div className="min-w-48 max-w-xs flex-1">
          <p className="text-sm font-semibold text-muted">Orçamento</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line">
            <div
              className="h-full bg-forest"
              style={{ width: `${Math.min(100, (bought / budget) * 100)}%` }}
            />
          </div>
          <p className="mt-1 text-xs text-muted">
            Comprado de {formatMoney(budget, budgetCurrency)}
          </p>
        </div>
      ) : null}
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
    { value: "todas", label: "Todas as prioridades" },
    { value: "muito", label: "Quero muito" },
    { value: "quero", label: "Quero" },
    { value: "talvez", label: "Talvez" },
  ];
  return (
    <div className="mt-4">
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

function CategoryManager({
  open,
  listId,
  categories,
  onClose,
  onChanged,
}: {
  open: boolean;
  listId: string;
  categories: WishCategory[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newName, setNewName] = useState("");
  const [newParent, setNewParent] = useState("");
  const [editing, setEditing] = useState<{ id: string; name: string; parent: string } | null>(null);
  const flat = useMemo(() => flattenCategories(categories), [categories]);
  const parentsWithChildren = useMemo(
    () => new Set(flat.flatMap((category) => category.ancestorIds.at(-1) ?? [])),
    [flat],
  );
  // A parent picked before may have been deleted or moved too deep since.
  const createOptions = parentOptions(categories, null);
  const createParent = createOptions.some((option) => option.id === newParent) ? newParent : "";

  async function run(action: () => Promise<unknown>, fallback: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
      return true;
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : fallback);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setError("Informe um nome.");
      return;
    }
    const ok = await run(
      () => createCategory(listId, name, createParent || null),
      "Não foi possível criar a categoria.",
    );
    // Keep the chosen parent so several subcategories can be added in a row.
    if (ok) setNewName("");
  }

  async function save(event: FormEvent<HTMLFormElement>, category: FlatCategory<WishCategory>) {
    event.preventDefault();
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      setError("Informe um nome.");
      return;
    }
    const parentId = editing.parent || null;
    const changes: { name?: string; parentId?: string | null } = {};
    if (name !== category.name) changes.name = name;
    if (parentId !== (category.parentId ?? null)) changes.parentId = parentId;
    if (changes.name === undefined && changes.parentId === undefined) {
      setEditing(null);
      return;
    }
    const ok = await run(
      () => updateCategory(category.id, changes),
      "Não foi possível salvar a categoria.",
    );
    if (ok) setEditing(null);
  }

  async function remove(category: FlatCategory<WishCategory>) {
    const parentName = categories.find((entry) => entry.id === category.parentId)?.name;
    const children = parentsWithChildren.has(category.id)
      ? parentName
        ? ` As subcategorias passam para “${parentName}”.`
        : " As subcategorias passam para o nível principal."
      : "";
    const message = `Excluir “${category.name}”?${children} Os itens desta categoria ficam sem categoria.`;
    if (!window.confirm(message)) return;
    await run(() => deleteCategory(category.id), "Não foi possível excluir.");
  }

  async function step(category: WishCategory, direction: -1 | 1) {
    const next = siblingIdsAfterStep(categories, category.id, direction);
    if (!next) return;
    await run(
      () => reorderCategories(listId, next.parentId, next.ids),
      "Não foi possível reordenar.",
    );
  }

  const field =
    "h-12 w-full rounded-lg border border-control bg-surface px-3 text-base text-ink outline-none focus-visible:border-accent";
  const label = "mb-1 mt-3 block text-sm font-bold text-ink";

  return (
    <Modal open={open} title="Categorias" onClose={onClose}>
      <h2 className="font-display text-2xl font-semibold">Categorias</h2>
      <form className="mt-2" onSubmit={(event) => void create(event)}>
        <label className={label} htmlFor="category-new-name">
          Nova categoria
        </label>
        <Input
          id="category-new-name"
          value={newName}
          disabled={busy}
          placeholder="Ex.: Periféricos"
          onChange={(event) => setNewName(event.target.value)}
        />
        <label className={label} htmlFor="category-new-parent">
          Dentro de
        </label>
        <select
          id="category-new-parent"
          value={createParent}
          disabled={busy}
          onChange={(event) => setNewParent(event.target.value)}
          className={field}
        >
          <option value="">Nenhuma (nível principal)</option>
          {createOptions.map((category) => (
            <option key={category.id} value={category.id}>
              {indentedName(category)}
            </option>
          ))}
        </select>
        <Button type="submit" className="mt-3 w-full" disabled={busy}>
          {createParent ? "Criar subcategoria" : "Criar categoria"}
        </Button>
      </form>
      {error ? (
        <p role="alert" className="mt-3 text-danger">
          {error}
        </p>
      ) : null}
      <ul className="mt-4" aria-label="Categorias da lista">
        {flat.map((category) => {
          const siblings = siblingsOf(categories, category.ancestorIds.at(-1) ?? null);
          const index = siblings.findIndex((entry) => entry.id === category.id);
          const isEditing = editing?.id === category.id;
          return (
            <li
              key={category.id}
              aria-label={categoryPath(categories, category.id)}
              className="border-b border-line py-2"
              style={{ paddingLeft: `${category.depth * 1}rem` }}
            >
              {isEditing ? (
                <form className="pb-1" onSubmit={(event) => void save(event, category)}>
                  <label className={label} htmlFor={`category-name-${category.id}`}>
                    Nome
                  </label>
                  <Input
                    id={`category-name-${category.id}`}
                    value={editing.name}
                    disabled={busy}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                  />
                  <label className={label} htmlFor={`category-parent-${category.id}`}>
                    Categoria pai
                  </label>
                  <select
                    id={`category-parent-${category.id}`}
                    value={editing.parent}
                    disabled={busy}
                    onChange={(event) => setEditing({ ...editing, parent: event.target.value })}
                    className={field}
                  >
                    <option value="">Nenhuma (nível principal)</option>
                    {parentOptions(categories, category.id).map((option) => (
                      <option key={option.id} value={option.id}>
                        {indentedName(option)}
                      </option>
                    ))}
                  </select>
                  <div className="mt-3 flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing(null)}
                    >
                      Cancelar
                    </Button>
                    <Button type="submit" size="sm" disabled={busy}>
                      Salvar
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-x-1">
                  <span className="min-w-32 flex-1 truncate">
                    {category.depth ? <span className="text-muted">↳ </span> : null}
                    {category.name}
                  </span>
                  <span className="flex shrink-0">
                    <button
                      type="button"
                      className="h-10 px-2 text-sm font-semibold disabled:opacity-40"
                      disabled={busy || index <= 0}
                      onClick={() => void step(category, -1)}
                    >
                      Subir
                    </button>
                    <button
                      type="button"
                      className="h-10 px-2 text-sm font-semibold disabled:opacity-40"
                      disabled={busy || index < 0 || index >= siblings.length - 1}
                      onClick={() => void step(category, 1)}
                    >
                      Descer
                    </button>
                    <button
                      type="button"
                      className="h-10 px-2 text-sm font-semibold"
                      disabled={busy}
                      onClick={() =>
                        setEditing({
                          id: category.id,
                          name: category.name,
                          parent: category.parentId ?? "",
                        })
                      }
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="h-10 px-2 text-sm font-bold text-danger"
                      disabled={busy}
                      onClick={() => void remove(category)}
                    >
                      Excluir
                    </button>
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {categories.length === 0 ? (
        <p className="mt-3 text-muted">
          Nenhuma categoria ainda. Crie uma acima ou no formulário do item.
        </p>
      ) : null}
    </Modal>
  );
}
