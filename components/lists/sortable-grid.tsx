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
import { useMemo } from "react";

import { CARD_GRID, type ItemCardProps } from "@/components/lists/item-card";
import { SortableItemCard } from "@/components/lists/sortable-item-card";
import { CardSlot } from "@/components/motion/card-motion";
import type { WishItem } from "@/lib/domain";

export type CardHandlers = Omit<ItemCardProps, "item" | "busy" | "priority" | "draggingEnabled">;

/**
 * The cards of one category with drag and drop. It sits in its own file, loaded on demand, so the
 * drag-and-drop library is not part of the page for people who can only read the list.
 */
export default function SortableGrid({
  categoryId,
  items,
  firstIsLcp,
  busyId,
  handlers,
  onReorder,
}: {
  categoryId: string | null;
  items: WishItem[];
  firstIsLcp: boolean;
  busyId: string | null;
  handlers: CardHandlers;
  onReorder: (categoryId: string | null, oldIndex: number, newIndex: number) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );
  const itemIds = useMemo(() => items.map((item) => item.id), [items]);

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((item) => item.id === active.id);
    const newIndex = items.findIndex((item) => item.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onReorder(categoryId, oldIndex, newIndex);
  }

  return (
    <DndContext
      // A fixed id keeps dnd-kit's aria ids the same in the server HTML and in the browser.
      id={`dnd-${categoryId ?? "none"}`}
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={itemIds} strategy={rectSortingStrategy}>
        <div className={CARD_GRID}>
          {items.map((item, index) => (
            <CardSlot key={item.id} id={item.id}>
              <SortableItemCard
                item={item}
                priority={firstIsLcp && index === 0}
                draggingEnabled
                busy={busyId === item.id}
                {...handlers}
              />
            </CardSlot>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}
