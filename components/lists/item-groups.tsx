"use client";

import { Plus } from "lucide-react";
import {
  Suspense,
  lazy,
  memo,
  useCallback,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import { CARD_GRID, ItemCard } from "@/components/lists/item-card";
import type { CardHandlers } from "@/components/lists/sortable-grid";
import { CardMoves, CardSlot } from "@/components/motion/card-motion";
import { CountUp } from "@/components/motion/count-up";
import { play, useGSAP } from "@/components/motion/gsap";
import type { ItemGroup } from "@/lib/arrange";
import type { WishItem } from "@/lib/domain";
import { DURATION, EASE, orderSignature } from "@/lib/motion";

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

  // The order of the cards; collapsing a section does not change it, so it never glides the cards.
  const signature = useMemo(
    () =>
      orderSignature(
        groups.map((group) => ({ key: group.id ?? "none", ids: group.items.map((i) => i.id) })),
      ),
    [groups],
  );
  // dnd-kit has already put a dropped card in place: the reorder that follows must not glide it.
  const skipMovesUntil = useRef(0);
  const skipMoves = useCallback(() => performance.now() < skipMovesUntil.current, []);
  const reorder = useCallback(
    (categoryId: string | null, oldIndex: number, newIndex: number) => {
      skipMovesUntil.current = performance.now() + 1000;
      onReorder(categoryId, oldIndex, newIndex);
    },
    [onReorder],
  );

  const container = useRef<HTMLDivElement>(null);
  const folding = useRef(new Set<string>());
  const opening = useRef<string | null>(null);
  const flipCollapsed = useCallback((key: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  // Closing folds the section's cards and its subcategories up before they leave the page;
  // opening lets them in and unfolds them from nothing (the effect below).
  const toggle = useCallback(
    (key: string, open: boolean) => {
      if (folding.current.has(key)) return;
      if (!open) {
        opening.current = key;
        flipCollapsed(key);
        return;
      }
      const targets = foldTargets(container.current, key);
      if (!targets.length) {
        flipCollapsed(key);
        return;
      }
      folding.current.add(key);
      play(
        targets,
        { overflow: "hidden", height: (index: number) => targets[index]!.offsetHeight },
        {
          height: 0,
          opacity: 0,
          marginBottom: 0,
          duration: DURATION.base,
          ease: EASE.exit,
          onComplete: () => {
            folding.current.delete(key);
            flipCollapsed(key);
          },
        },
        container.current,
      );
    },
    [flipCollapsed],
  );

  useGSAP(
    () => {
      const key = opening.current;
      opening.current = null;
      if (!key) return;
      const targets = foldTargets(container.current, key);
      const ends = targets.map((element) => ({
        height: element.offsetHeight,
        marginBottom: parseFloat(getComputedStyle(element).marginBottom) || 0,
      }));
      play(
        targets,
        { height: 0, opacity: 0, marginBottom: 0, overflow: "hidden" },
        {
          height: (index: number) => ends[index]!.height,
          marginBottom: (index: number) => ends[index]!.marginBottom,
          opacity: 1,
          duration: DURATION.base,
          ease: EASE.enter,
          clearProps: "height,opacity,marginBottom,overflow",
        },
        container.current,
      );
    },
    { dependencies: [collapsed] },
  );

  return (
    <CardMoves signature={signature} skip={skipMoves}>
      <div ref={container} data-motion="groups" className="mt-2">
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
            onReorder={reorder}
          />
        ))}
      </div>
    </CardMoves>
  );
});

/** What folds when a section closes: its own cards and every subcategory section below it. */
function foldTargets(container: HTMLElement | null, key: string): HTMLElement[] {
  if (!container) return [];
  const section = container.querySelector(`section[data-group-key="${CSS.escape(key)}"]`);
  const body = section?.querySelector<HTMLElement>(":scope > [data-group-body]");
  const below = container.querySelectorAll<HTMLElement>(
    `section[data-ancestors~="${CSS.escape(key)}"]`,
  );
  return [...(body ? [body] : []), ...below];
}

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
  onToggle: (key: string, open: boolean) => void;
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
        <CardSlot key={item.id} id={item.id}>
          <ItemCard
            item={item}
            priority={lcp && index === 0}
            draggingEnabled={false}
            busy={busyId === item.id}
            {...handlers}
          />
        </CardSlot>
      ))}
    </div>
  );
  const key = group.id ?? "none";

  return (
    <section
      data-group-key={key}
      data-ancestors={group.ancestorIds.join(" ") || undefined}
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
          onClick={() => onToggle(key, open)}
        >
          {/* A small turn like the switches' knob: a CSS transition, off with reduced motion. */}
          <span
            aria-hidden
            className={`inline-block text-ink transition-transform duration-200 motion-reduce:transition-none ${open ? "" : "-rotate-90"}`}
          >
            ▾
          </span>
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
            <SectionTotal
              total={remaining}
              className="hidden font-display text-lg text-forest sm:inline"
            />
          ) : null}
          {bought ? (
            <SectionTotal total={bought} className="hidden text-muted line-through sm:inline" />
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
        <div data-group-body>
          {group.items.length === 0 ? (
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
          )}
        </div>
      ) : null}
    </section>
  );
});

type SectionSum = { amount: number; currency: string | null } | "mixed";

function oneTotal(items: WishItem[]): SectionSum | null {
  const priced = items.filter((item) => item.price != null);
  if (!priced.length) return null;
  const codes = new Set(priced.map((item) => (item.currency ?? "").toUpperCase()));
  if (codes.size !== 1) return "mixed";
  const code = [...codes][0];
  const sum = priced.reduce((total, item) => total + (item.price ?? 0), 0);
  return { amount: sum, currency: code || null };
}

/** A section's sum runs to its new value; several currencies cannot be summed and only say so. */
function SectionTotal({ total, className }: { total: SectionSum; className: string }) {
  if (total === "mixed") return <span className={className}>preços em mais de uma moeda</span>;
  return (
    <CountUp as="span" amount={total.amount} currency={total.currency} className={className} />
  );
}
