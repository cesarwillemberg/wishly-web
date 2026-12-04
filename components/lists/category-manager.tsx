"use client";

import { useMemo, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  ApiError,
  createCategory,
  deleteCategory,
  reorderCategories,
  updateCategory,
} from "@/lib/client-api";
import {
  categoryPath,
  flattenCategories,
  indentedName,
  parentOptions,
  siblingIdsAfterStep,
  siblingsOf,
  type FlatCategory,
} from "@/lib/categories";
import type { WishCategory } from "@/lib/domain";
import { TOUR_TARGETS } from "@/lib/onboarding";

export function CategoryManager({
  open,
  listId,
  categories,
  onClose,
  onChanged,
  onExited,
}: {
  open: boolean;
  onExited?: () => void;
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
    <Modal open={open} title="Categorias" onClose={onClose} onExited={onExited}>
      <h2 className="font-display text-2xl font-semibold">Categorias</h2>
      <form className="mt-2" onSubmit={(event) => void create(event)}>
        <label className={label} htmlFor="category-new-name">
          Nova categoria
        </label>
        <Input
          id="category-new-name"
          data-tour={TOUR_TARGETS.categoryName}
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
          data-tour={TOUR_TARGETS.categoryParent}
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
      {/* One block for the tutorial, so it has something to point at while the list is empty. */}
      <div data-tour={TOUR_TARGETS.categoryList}>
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
      </div>
    </Modal>
  );
}
