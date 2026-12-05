"use client";

import {
  CalendarHeart,
  ChevronUp,
  List,
  LogOut,
  PanelLeftClose,
  Plus,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { useId, useState, type FormEvent } from "react";

import { useSessionUser } from "@/components/app-shell";
import { Avatar } from "@/components/avatar";
import { OnboardingMenuItems } from "@/components/onboarding/onboarding-menu-items";
import { ActionError, actionError } from "@/components/plans/plan-limit";
import { PlusMenuItem, usePlusOffer } from "@/components/plans/plus-menu-item";
import { avatarSrc } from "@/lib/account";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { SidebarEntriesSkeleton } from "@/components/lists/skeletons";
import { createList } from "@/lib/client-api";
import { roleLabel, type WishList } from "@/lib/domain";

export function ListSidebar({
  lists,
  loading = false,
  currentId,
  onClose,
  onCollapse,
  onCreated,
}: {
  lists: WishList[];
  /** True while the lists have not arrived: placeholders take the place of the entries. */
  loading?: boolean;
  currentId: string;
  onClose: () => void;
  /** Hides the sidebar on wide screens; omitted where it cannot be hidden. */
  onCollapse?: () => void;
  onCreated: (list: WishList) => void;
}) {
  const user = useSessionUser();
  const offerPlus = usePlusOffer();
  const logoutFormId = useId();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<{ text: string; plan: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError({ text: "Informe um nome.", plan: false });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const list = await createList(trimmed);
      setName("");
      setCreating(false);
      onCreated(list);
    } catch (reason) {
      setError(actionError(reason, "Não foi possível criar."));
      setBusy(false);
    }
  }

  return (
    <aside className="flex h-full flex-col border-r border-line bg-cream pt-[env(safe-area-inset-top)] ps-[env(safe-area-inset-left)] text-ink">
      <div className="flex h-16 items-center justify-between px-4">
        <Link
          href="/"
          onClick={onClose}
          className="font-display text-[28px] leading-none font-semibold text-ink italic"
        >
          Wishly
        </Link>
        {onCollapse ? (
          <button
            type="button"
            aria-label="Recolher barra lateral"
            title="Recolher barra lateral"
            onClick={onCollapse}
            className="hidden size-10 cursor-pointer place-items-center rounded-lg text-muted hover:text-ink focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none lg:grid"
          >
            <PanelLeftClose className="size-5" />
          </button>
        ) : null}
      </div>
      <p className="px-4 pb-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">
        Suas listas
      </p>
      <nav data-scroll-lock className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2">
        {loading ? <SidebarEntriesSkeleton /> : null}
        {lists.map((list) => {
          const current = list.id === currentId;
          return (
            <Link
              key={list.id}
              href={`/list/${list.id}`}
              aria-current={current ? "page" : undefined}
              onClick={onClose}
              className={
                current
                  ? "mb-1 flex items-center gap-3 rounded-xl bg-accent/10 px-2.5 py-2.5"
                  : "mb-1 flex items-center gap-3 rounded-xl px-2.5 py-2.5 hover:bg-paper"
              }
            >
              <span
                className={
                  current
                    ? "grid size-8 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent"
                    : "grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-muted"
                }
              >
                <List className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{list.name}</span>
                <span className="block truncate text-xs text-muted">{listMeta(list)}</span>
              </span>
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-line px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {creating ? (
          <form onSubmit={onSubmit} className="mb-1 px-1">
            <Input
              value={name}
              placeholder="Nome da lista"
              onChange={(event) => setName(event.target.value)}
            />
            <ActionError error={error} className="mt-2 text-sm" />
            <div className="mt-2 flex gap-2">
              <Button type="submit" size="sm" disabled={busy}>
                {busy ? "Salvando…" : "Criar"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setCreating(false);
                  setError(null);
                }}
              >
                Cancelar
              </Button>
            </div>
          </form>
        ) : (
          <button type="button" className={actionClass} onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            Nova lista
          </button>
        )}
        <form id={logoutFormId} action="/api/auth/logout" method="post" />
        <Menu>
          <MenuTrigger className="mt-1 flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left outline-none hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent">
            <Avatar name={user.name} src={avatarSrc(user)} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <ChevronUp className="size-4 shrink-0 text-muted" />
          </MenuTrigger>
          <MenuContent
            side="top"
            align="start"
            className="w-[var(--radix-dropdown-menu-trigger-width)]"
          >
            {offerPlus ? <PlusMenuItem onLeave={onClose} /> : null}
            <MenuItem asChild>
              <Link href="/eventos" onClick={onClose}>
                <CalendarHeart className="size-5" />
                Meus eventos
              </Link>
            </MenuItem>
            <MenuItem asChild>
              <Link href="/configuracoes" onClick={onClose}>
                <Settings className="size-5" />
                Configurações
              </Link>
            </MenuItem>
            <OnboardingMenuItems onLeave={onClose} />
            <MenuItem
              className="text-danger data-[highlighted]:bg-danger/10"
              onSelect={() => {
                const form = document.getElementById(logoutFormId);
                if (form instanceof HTMLFormElement) form.requestSubmit();
              }}
            >
              <LogOut className="size-5" />
              Sair
            </MenuItem>
          </MenuContent>
        </Menu>
      </div>
    </aside>
  );
}

const actionClass =
  "flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink hover:bg-paper";

function listMeta(list: WishList) {
  const count = list.itemCount === 1 ? "1 item" : `${list.itemCount} itens`;
  if (list.role === "owner") return count;
  return `${count} · ${roleLabel(list.role)}`;
}
