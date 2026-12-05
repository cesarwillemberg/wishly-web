"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MoreVertical, Plus } from "lucide-react";
import Link from "next/link";
import { useRef, useState, type ReactNode, type RefObject } from "react";

import { gsap, play, playAsync, useGSAP } from "@/components/motion/gsap";
import { ActionError, actionError } from "@/components/plans/plan-limit";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { createList, deleteList, renameList } from "@/lib/client-api";
import { roleLabel, type WishList } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import { DURATION, EASE, staggerAmount } from "@/lib/motion";
import { TOUR_TARGETS } from "@/lib/onboarding";

/*
 * The list cards, shared by the home page ("Suas listas", the first few) and `/listas` (all of
 * them): the grid, one card, "Nova lista", and the create/rename/delete dialogs.
 */

type ActionErrorState = { text: string; plan: boolean } | null;

/** Same columns as `LIST_COLUMNS` in skeletons.tsx, so the placeholders line up with the cards. */
export const LIST_GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-4";

/** "Nova lista". `tour` marks it as the home tour's "Comece por uma lista" step. */
export function NewListButton({ onClick, tour = false }: { onClick: () => void; tour?: boolean }) {
  return (
    <Button type="button" onClick={onClick} data-tour={tour ? TOUR_TARGETS.newList : undefined}>
      <Plus />
      Nova lista
    </Button>
  );
}

/** A grid of list cards; the first time it shows, the cards on screen rise one after the other. */
export function ListGrid({
  lists,
  label,
  className,
  tour,
  onRename,
  onDelete,
}: {
  lists: WishList[];
  label?: string;
  className?: string;
  tour?: string;
  onRename: (list: WishList) => void;
  onDelete: (list: WishList) => void;
}) {
  const grid = useRef<HTMLUListElement>(null);
  const cascaded = useRef(false);
  const hasLists = lists.length > 0;
  useGSAP(
    () => {
      if (!hasLists || cascaded.current || !grid.current) return;
      cascaded.current = true;
      const cards = Array.from(grid.current.children).filter(
        (card) => card.getBoundingClientRect().top < window.innerHeight,
      );
      if (!cards.length) return;
      play(
        cards,
        { opacity: 0, y: 8 },
        {
          opacity: 1,
          y: 0,
          duration: DURATION.base,
          ease: EASE.enter,
          stagger: { amount: staggerAmount(cards.length) },
          clearProps: "opacity,transform",
        },
        grid.current,
      );
    },
    { dependencies: [hasLists] },
  );

  return (
    <ul
      ref={grid}
      aria-label={label}
      data-tour={tour}
      data-motion="lists"
      className={`${LIST_GRID} ${className ?? ""}`}
    >
      {lists.map((list) => (
        <li key={list.id} data-list-id={list.id}>
          <ListCard list={list} onRename={() => onRename(list)} onDelete={() => onDelete(list)} />
        </li>
      ))}
    </ul>
  );
}

/**
 * Creating, renaming and deleting a list. `container` must hold the cards, so a deleted card can
 * fade out before the lists are read again; `dialogs` must be rendered by the page.
 */
export function useListEditing(container: RefObject<HTMLElement | null>): {
  startCreate: () => void;
  startRename: (list: WishList) => void;
  startDelete: (list: WishList) => void;
  /** No dialog is open. */
  idle: boolean;
  dialogs: ReactNode;
} {
  const queryClient = useQueryClient();
  const [editor, setEditor] = useState<{ mode: "create" | "rename"; list?: WishList } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WishList | null>(null);
  const [error, setError] = useState<ActionErrorState>(null);

  const save = useMutation({
    mutationFn: async (name: string) => {
      if (editor?.mode === "rename" && editor.list) return renameList(editor.list.id, name);
      return createList(name);
    },
    onSuccess: async () => {
      setEditor(null);
      setError(null);
      await queryClient.invalidateQueries({ queryKey: ["lists"] });
    },
    onError: (reason) => setError(actionError(reason, "Não foi possível salvar.")),
  });

  const remove = useMutation({
    mutationFn: (id: string) => deleteList(id),
    onSuccess: async (_result, id) => {
      setPendingDelete(null);
      // The card fades out before the lists are read again.
      const card = container.current?.querySelector<HTMLElement>(
        `[data-list-id="${CSS.escape(id)}"]`,
      );
      if (card) {
        await playAsync(
          card,
          null,
          { opacity: 0, scale: 0.96, duration: DURATION.base, ease: EASE.exit },
          card.closest("ul"),
        );
      }
      await queryClient.invalidateQueries({ queryKey: ["lists"] });
      // Still there (the refresh failed): show it again.
      const fresh = queryClient.getQueryData<WishList[]>(["lists"]);
      if (card && fresh?.some((list) => list.id === id)) {
        gsap.set(card, { clearProps: "opacity,transform" });
      }
    },
    onError: (reason) => setError(actionError(reason, "Não foi possível excluir.")),
  });

  const dialogs = (
    <>
      <NameDialog
        open={editor != null}
        title={editor?.mode === "rename" ? "Renomear lista" : "Nova lista"}
        confirm={editor?.mode === "rename" ? "Salvar" : "Criar"}
        initial={editor?.list?.name ?? ""}
        busy={save.isPending}
        error={error}
        onClose={() => setEditor(null)}
        onSave={(name) => save.mutate(name)}
      />
      <Modal
        open={pendingDelete != null}
        title="Excluir lista"
        onClose={() => setPendingDelete(null)}
      >
        <h2 className="font-display text-2xl font-semibold">Excluir “{pendingDelete?.name}”?</h2>
        <p className="mt-3 leading-[1.4] text-muted">
          A lista e os itens saem da sua conta. O link compartilhado deixa de funcionar.
        </p>
        <ActionError error={error} className="mt-3" />
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => setPendingDelete(null)}>
            Cancelar
          </Button>
          <Button
            type="button"
            className="bg-danger"
            disabled={remove.isPending}
            onClick={() => pendingDelete && remove.mutate(pendingDelete.id)}
          >
            Excluir
          </Button>
        </div>
      </Modal>
    </>
  );

  return {
    startCreate: () => {
      setError(null);
      setEditor({ mode: "create" });
    },
    startRename: (list) => {
      setError(null);
      setEditor({ mode: "rename", list });
    },
    startDelete: (list) => {
      setError(null);
      setPendingDelete(list);
    },
    idle: editor == null && pendingDelete == null,
    dialogs,
  };
}

function ListCard({
  list,
  onRename,
  onDelete,
}: {
  list: WishList;
  onRename: () => void;
  onDelete: () => void;
}) {
  const pending = list.totals[0];
  const bought = list.purchasedTotals[0];
  return (
    <article className="flex h-full min-h-[190px] flex-col rounded-3xl bg-cream p-5">
      <Link href={`/list/${list.id}`} className="min-w-0 flex-1">
        <span className="flex items-start gap-2">
          <span className="line-clamp-2 min-w-0 flex-1 font-display text-2xl leading-tight font-semibold [overflow-wrap:anywhere]">
            {list.name}
          </span>
          {list.collaborative ? (
            <span className="rounded-full bg-chip px-2 py-1 text-xs font-bold text-ink">
              Compartilhada
            </span>
          ) : null}
        </span>
        {list.collaborative && list.members.length > 0 ? (
          <span className="mt-2 block truncate text-sm text-muted">
            {list.members.map((member) => member.label || member.email).join(", ")}
          </span>
        ) : null}
        <span className="mt-2 block text-muted">
          {list.itemCount === 1 ? "1 item" : `${list.itemCount} itens`}
        </span>
        {pending ? (
          <span className="mt-3 block">
            <span className="block text-sm text-muted">Falta comprar</span>
            <span className="block font-display text-2xl whitespace-nowrap text-forest">
              {formatMoney(pending.amount, pending.currency)}
            </span>
          </span>
        ) : list.purchasedTotals.length > 0 ? (
          <span className="mt-2 block font-display text-xl text-forest">Nada pendente</span>
        ) : (
          <span className="mt-2 block text-sm text-muted">Sem preços ainda</span>
        )}
        {bought ? (
          <span className="block text-muted line-through">
            Já comprado {formatMoney(bought.amount, bought.currency)}
          </span>
        ) : null}
      </Link>
      <div className="mt-4 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-accent">
          {!list.writable
            ? "Só leitura"
            : list.shareToken && !list.collaborative
              ? "Link público"
              : list.role !== "owner"
                ? roleLabel(list.role)
                : ""}
        </span>
        {list.role === "owner" ? (
          <Menu>
            <MenuTrigger
              aria-label={`Ações de ${list.name}`}
              className="ml-auto grid size-10 cursor-pointer place-items-center rounded-lg text-muted hover:text-ink focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
            >
              <MoreVertical className="size-5" />
            </MenuTrigger>
            <MenuContent>
              <MenuItem onSelect={onRename}>Renomear</MenuItem>
              <MenuItem onSelect={onDelete} className="text-danger">
                Excluir
              </MenuItem>
            </MenuContent>
          </Menu>
        ) : null}
      </div>
    </article>
  );
}

function NameDialog({
  open,
  title,
  confirm,
  initial,
  busy,
  error,
  onClose,
  onSave,
}: {
  open: boolean;
  title: string;
  confirm: string;
  initial: string;
  busy: boolean;
  error: ActionErrorState;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <NameFields
        key={`${title}:${initial}`}
        title={title}
        confirm={confirm}
        initial={initial}
        busy={busy}
        error={error}
        onClose={onClose}
        onSave={onSave}
      />
    </Modal>
  );
}

function NameFields({
  title,
  confirm,
  initial,
  busy,
  error,
  onClose,
  onSave,
}: {
  title: string;
  confirm: string;
  initial: string;
  busy: boolean;
  error: ActionErrorState;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [name, setName] = useState(initial);
  const [localError, setLocalError] = useState<string | null>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) {
          setLocalError("Informe um nome.");
          return;
        }
        onSave(trimmed);
      }}
    >
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <label className="mt-4 block text-sm font-bold" htmlFor="list-name">
        Nome da lista
      </label>
      <Input
        id="list-name"
        className="mt-2"
        value={name}
        autoFocus
        onChange={(event) => setName(event.target.value)}
      />
      {localError ? (
        <p className="mt-3 text-danger">{localError}</p>
      ) : (
        <ActionError error={error} className="mt-3" />
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Salvando…" : confirm}
        </Button>
      </div>
    </form>
  );
}
