"use client";

import { ChevronDown, ListFilter, X } from "lucide-react";
import { useMemo } from "react";

import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  UNCATEGORIZED_FILTER,
  categoryPath,
  filterChips,
  flattenCategories,
  toggleCategoryFilter,
} from "@/lib/categories";
import type { WishCategory } from "@/lib/domain";

/**
 * Category filter as a menu of checkboxes plus one removable chip per ticked
 * branch. An empty selection shows every category.
 */
export function CategoryFilter({
  categories,
  selected,
  onChange,
}: {
  categories: WishCategory[];
  selected: ReadonlySet<string>;
  onChange: (next: Set<string>) => void;
}) {
  const flat = useMemo(() => flattenCategories(categories), [categories]);
  const chips = useMemo(() => filterChips(categories, selected), [categories, selected]);

  function toggle(id: string) {
    onChange(toggleCategoryFilter(categories, selected, id));
  }

  function remove(ids: string[]) {
    const next = new Set(selected);
    ids.forEach((id) => next.delete(id));
    onChange(next);
  }

  return (
    <>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-control px-3 text-sm font-semibold text-ink"
          >
            <ListFilter aria-hidden className="size-4" />
            <span>Filtrar categorias</span>
            {selected.size ? <span>({selected.size})</span> : null}
            <ChevronDown aria-hidden className="size-4" />
          </button>
        </MenuTrigger>
        <MenuContent
          align="start"
          collisionPadding={16}
          className="max-h-[min(24rem,var(--radix-dropdown-menu-content-available-height))] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto"
        >
          {selected.size ? (
            <>
              <MenuItem onSelect={() => onChange(new Set())}>Limpar seleção</MenuItem>
              <MenuSeparator />
            </>
          ) : null}
          {flat.map((category) => (
            <MenuCheckboxItem
              key={category.id}
              aria-label={category.depth ? categoryPath(categories, category.id) : category.name}
              checked={selected.has(category.id)}
              // Keeps the menu open so several categories can be ticked in a row.
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={() => toggle(category.id)}
              style={{ paddingLeft: `${0.75 + category.depth * 1.25}rem` }}
            >
              <span className="min-w-0 break-words">{category.name}</span>
            </MenuCheckboxItem>
          ))}
          <MenuSeparator />
          <MenuCheckboxItem
            checked={selected.has(UNCATEGORIZED_FILTER)}
            onSelect={(event) => event.preventDefault()}
            onCheckedChange={() => toggle(UNCATEGORIZED_FILTER)}
          >
            Sem categoria
          </MenuCheckboxItem>
        </MenuContent>
      </Menu>
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          aria-label={`Remover filtro ${chip.label}`}
          onClick={() => remove(chip.ids)}
          className="flex h-10 min-w-0 max-w-full items-center gap-1.5 rounded-full bg-chip pl-3 pr-2 text-sm font-semibold text-ink"
        >
          <span className="truncate">{chip.label}</span>
          <X aria-hidden className="size-4 shrink-0" />
        </button>
      ))}
    </>
  );
}
