"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { memo, type HTMLAttributes } from "react";

import { ItemCardView, type ItemCardProps } from "@/components/lists/item-card";

/** A card that can be dragged. Only loaded (with dnd-kit) for people who can reorder the list. */
export const SortableItemCard = memo(function SortableItemCard(props: ItemCardProps) {
  const sortable = useSortable({ id: props.item.id, disabled: !props.draggingEnabled });
  return (
    <ItemCardView
      {...props}
      frame={{
        ref: sortable.setNodeRef,
        style: {
          transform: CSS.Transform.toString(sortable.transform),
          transition: sortable.transition,
        },
        dragging: sortable.isDragging,
        handle: { ...sortable.attributes, ...sortable.listeners } as HTMLAttributes<HTMLElement>,
      }}
    />
  );
});
