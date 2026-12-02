"use client";

import { Plus } from "lucide-react";
import { Suspense, lazy, memo, useCallback, useMemo, useState, type CSSProperties } from "react";

import { CARD_GRID, ItemCard } from "@/components/lists/item-card";
import type { CardHandlers } from "@/components/lists/sortable-grid";
import type { ItemGroup } from "@/lib/arrange";
import type { WishItem } from "@/lib/domain";
import { formatMoney } from "@/lib/money";

// Drag and drop (dnd-kit) is a separate chunk: only people who can reorder download it.
const loadSortableGrid = () => import("@/components/lists/sortable-grid");
const SortableGrid = lazy(loadSortableGrid);
export const preloadSortableGrid = () => void loadSortableGrid();

export const ItemGroups = memo(function ItemGroups({
  groups,
  canEdit,
  canDrag,
  reorderHint,
  busyId,
  onAddInCategory,
  onEdit,
  onDelete,
  onRefresh,
  onTogglePurchased,
  onReserve,
  onUnreserve,
  onHistory,
  onReorder,
}: {
  groups: ItemGroup<WishItem>[];
  canEdit: boolean;
  canDrag: boolean;
  reorderHint: string | null;
  busyId: string | null;
  onAddInCategory: ((categoryId: string | null) => void) | null;
  onEdit: (item: WishItem) => void;
  onDelete: (item: WishItem) => void;
  onRefresh: (item: WishItem) => void;
  onTogglePurchased: (item: WishItem) => void;
  onReserve: (item: WishItem) => void;
  onUnreserve: (item: WishItem) => void;
  onHistory: (item: WishItem) => void;
  onReorder: (categoryId: string | null, oldIndex: number, newIndex: number) => void;
}) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  // A collapsed category also hides every subcategory below it.
  const visible = groups.filter((group) => !group.ancestorIds.some((id) => collapsed.has(id)));
  const lcpIndex = visible.findIndex((entry) => entry.items.length > 0);
  // One object for every card, so a card's props only change when its own item does.
  const handlers = useMemo<CardHandlers>(
    () => ({
      canEdit,
      onEdit,
      onDelete,
      onRefresh,
      onTogglePurchased,
      onReserve,
      onUnreserve,
      onHistory,
    }),
    [canEdit, onEdit, onDelete, onRefresh, onTogglePurchased, onReserve, onUnreserve, onHistory],
  );

  const toggle = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  return (
    <div className="mt-2">
      {reorderHint ? <p className="mb-3 text-sm text-muted">{reorderHint}</p> : null}
      {visible.map((group, groupIndex) => (
        <Group
          key={group.id ?? "none"}
          lcp={groupIndex === lcpIndex}
          open={!collapsed.has(group.id ?? "none")}
          onToggle={toggle}
          group={group}
          canDrag={canDrag && group.items.length > 1}
          busyId={busyId}
          handlers={handlers}
          onAddInCategory={onAddInCategory}
          onReorder={onReorder}
        />
      ))}
    </div>
  );
});

const Group = memo(function Group({
  group,
  lcp,
  open,
  onToggle,
  canDrag,
  busyId,
  handlers,
  onAddInCategory,
  onReorder,
}: {
  group: ItemGroup<WishItem>;
  lcp: boolean;
  open: boolean;
  onToggle: (key: string) => void;
  canDrag: boolean;
  busyId: string | null;
  handlers: CardHandlers;
  onAddInCategory: ((categoryId: string | null) => void) | null;
  onReorder: (categoryId: string | null, oldIndex: number, newIndex: number) => void;
}) {
  // Counts and totals include every subcategory, so "Periféricos" sums its mouse and keyboard.
  const { remaining, bought } = useMemo(
    () => ({
      remaining: oneTotal(group.allItems.filter((item) => !item.purchased)),
      bought: oneTotal(group.allItems.filter((item) => item.purchased)),
    }),
    [group.allItems],
  );
  const count = group.allItems.length;
  const nested = group.depth > 0;

  const plainGrid = (
    <div className={CARD_GRID}>
      {group.items.map((item, index) => (
        <ItemCard
          key={item.id}
          item={item}
          priority={lcp && index === 0}
          draggingEnabled={false}
          busy={busyId === item.id}
          {...handlers}
        />
      ))}
    </div>
  );

  return (
    <section
      data-depth={group.depth}
      style={{ "--depth": group.depth } as CSSProperties}
      className={
        nested
          ? "mb-5 ml-[calc(var(--depth)*0.75rem)] border-l-2 border-line pl-3 sm:ml-[calc(var(--depth)*1.5rem)] sm:pl-4"
          : "mb-6"
      }
    >
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          aria-expanded={open}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
          onClick={() => onToggle(group.id ?? "none")}
        >
          <span className="text-ink">{open ? "▾" : "▸"}</span>
          <span
            className={
              nested
                ? "truncate font-display text-xl font-semibold"
                : "truncate font-display text-2xl font-semibold"
            }
          >
            {group.name}
          </span>
          <span className="shrink-0 text-sm font-semibold text-muted">
            {count === 1 ? "1 item" : `${count} itens`}
          </span>
          {remaining ? (
            <span className="hidden font-display text-lg text-forest sm:inline">{remaining}</span>
          ) : null}
          {bought ? (
            <span className="hidden text-muted line-through sm:inline">{bought}</span>
          ) : null}
        </button>
        {handlers.canEdit && onAddInCategory ? (
          <button
            type="button"
            aria-label={`Adicionar item em ${group.name}`}
            className="grid size-12 place-items-center rounded-lg text-ink"
            onClick={() => onAddInCategory(group.id)}
          >
            <Plus className="size-5" />
          </button>
        ) : null}
      </div>
      {open ? (
        group.items.length === 0 ? (
          count === 0 ? (
            <p className="text-muted">Nenhum item nesta categoria</p>
          ) : null
        ) : canDrag ? (
          // While the drag-and-drop chunk arrives the same cards show, inert: a menu opened in
          // them would close when the sortable cards replace them.
          <Suspense
            fallback={
              <div inert className="contents">
                {plainGrid}
              </div>
            }
          >
            <SortableGrid
              categoryId={group.id}
              items={group.items}
              firstIsLcp={lcp}
              busyId={busyId}
              handlers={handlers}
              onReorder={onReorder}
            />
          </Suspense>
        ) : (
          plainGrid
        )
      ) : null}
    </section>
  );
});

function oneTotal(items: WishItem[]): string | null {
  const priced = items.filter((item) => item.price != null);
  if (!priced.length) return null;
  const codes = new Set(priced.map((item) => (item.currency ?? "").toUpperCase()));
  if (codes.size !== 1) return "preços em mais de uma moeda";
  const code = [...codes][0];
  const sum = priced.reduce((total, item) => total + (item.price ?? 0), 0);
  return formatMoney(sum, code || null);
}
