"use client";

import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, rectSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import { useState, type CSSProperties } from "react";

import { ItemCard } from "@/components/lists/item-card";
import type { ItemGroup } from "@/lib/arrange";
import type { WishItem } from "@/lib/domain";
import { formatMoney } from "@/lib/money";

export function ItemGroups({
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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  // A collapsed category also hides every subcategory below it.
  const visible = groups.filter((group) => !group.ancestorIds.some((id) => collapsed.has(id)));
  const lcpIndex = visible.findIndex((entry) => entry.items.length > 0);

  function toggle(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="mt-2">
      {reorderHint ? <p className="mb-3 text-sm text-muted">{reorderHint}</p> : null}
      {visible.map((group, groupIndex) => (
        <Group
          key={group.id ?? "none"}
          lcp={groupIndex === lcpIndex}
          open={!collapsed.has(group.id ?? "none")}
          onToggle={() => toggle(group.id ?? "none")}
          group={group}
          canEdit={canEdit}
          canDrag={canDrag && group.items.length > 1}
          busyId={busyId}
          sensors={sensors}
          onAddInCategory={onAddInCategory}
          onEdit={onEdit}
          onDelete={onDelete}
          onRefresh={onRefresh}
          onTogglePurchased={onTogglePurchased}
          onReserve={onReserve}
          onUnreserve={onUnreserve}
          onHistory={onHistory}
          onReorder={onReorder}
        />
      ))}
    </div>
  );
}

function Group({
  group,
  lcp,
  open,
  onToggle,
  canEdit,
  canDrag,
  busyId,
  sensors,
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
  group: ItemGroup<WishItem>;
  lcp: boolean;
  open: boolean;
  onToggle: () => void;
  canEdit: boolean;
  canDrag: boolean;
  busyId: string | null;
  sensors: ReturnType<typeof useSensors>;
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
  // Counts and totals include every subcategory, so "Periféricos" sums its mouse and keyboard.
  const remaining = oneTotal(group.allItems.filter((item) => !item.purchased));
  const bought = oneTotal(group.allItems.filter((item) => item.purchased));
  const count = group.allItems.length;
  const nested = group.depth > 0;

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = group.items.findIndex((item) => item.id === active.id);
    const newIndex = group.items.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(group.id, oldIndex, newIndex);
  }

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
          onClick={onToggle}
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
        {canEdit && onAddInCategory ? (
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
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext
              items={group.items.map((item) => item.id)}
              strategy={rectSortingStrategy}
            >
              <div className="grid auto-rows-auto grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] items-stretch gap-4">
                {group.items.map((item, index) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    priority={lcp && index === 0}
                    canEdit={canEdit}
                    draggingEnabled={canDrag}
                    busy={busyId === item.id}
                    onEdit={() => onEdit(item)}
                    onDelete={() => onDelete(item)}
                    onRefresh={() => onRefresh(item)}
                    onTogglePurchased={() => onTogglePurchased(item)}
                    onReserve={() => onReserve(item)}
                    onUnreserve={() => onUnreserve(item)}
                    onHistory={() => onHistory(item)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )
      ) : null}
    </section>
  );
}

function oneTotal(items: WishItem[]): string | null {
  const priced = items.filter((item) => item.price != null);
  if (!priced.length) return null;
  const codes = new Set(priced.map((item) => (item.currency ?? "").toUpperCase()));
  if (codes.size !== 1) return "preços em mais de uma moeda";
  const code = [...codes][0];
  const sum = priced.reduce((total, item) => total + (item.price ?? 0), 0);
  return formatMoney(sum, code || null);
}
