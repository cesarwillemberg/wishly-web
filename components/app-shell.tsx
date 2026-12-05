"use client";

import { CalendarHeart, Settings } from "lucide-react";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";

import { Avatar } from "@/components/avatar";
import { NotificationsBell } from "@/components/notifications-bell";
import { OnboardingMenuItems } from "@/components/onboarding/onboarding-menu-items";
import { PlusMenuItem, usePlusOffer } from "@/components/plans/plus-menu-item";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import { avatarSrc } from "@/lib/account";
import type { SessionUser } from "@/lib/api/parse";
import { TOUR_TARGETS } from "@/lib/onboarding";

export const UserContext = createContext<SessionUser | null>(null);

export function useSessionUser() {
  const user = useContext(UserContext);
  if (!user) throw new Error("Sessão ausente");
  return user;
}

export const pageFrame =
  "w-full ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] md:ps-[max(1.5rem,env(safe-area-inset-left))] md:pe-[max(1.5rem,env(safe-area-inset-right))] lg:ps-[max(2rem,env(safe-area-inset-left))] lg:pe-[max(2rem,env(safe-area-inset-right))]";

export function AppShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  return (
    <UserContext value={user}>
      <div className="flex min-h-dvh flex-col bg-paper text-ink">
        <form id="logout-form" action="/api/auth/logout" method="post" />
        <header className="bg-brand pt-[env(safe-area-inset-top)]">
          <div className={`${pageFrame} flex h-16 items-center gap-2`}>
            <Link
              href="/"
              className="min-w-0 font-display text-[28px] leading-none font-semibold text-brand-cream italic"
            >
              Wishly
            </Link>
            <div className="ml-auto flex items-center gap-1">
              <NotificationsBell tone="brand" />
              <AccountMenu user={user} />
            </div>
          </div>
        </header>
        <main className={`${pageFrame} flex-1 py-6`}>{children}</main>
      </div>
    </UserContext>
  );
}

function AccountMenu({ user }: { user: SessionUser }) {
  const offerPlus = usePlusOffer();
  return (
    <Menu>
      <MenuTrigger
        aria-label="Conta"
        data-tour={TOUR_TARGETS.account}
        className="flex h-12 max-w-[12rem] cursor-pointer items-center gap-2 rounded-lg px-1.5 text-brand-cream outline-none hover:bg-white/10 focus-visible:ring-[1.4px] focus-visible:ring-accent"
      >
        <Avatar name={user.name} src={avatarSrc(user)} />
        <span className="hidden truncate text-sm font-semibold sm:inline">{user.name}</span>
      </MenuTrigger>
      <MenuContent>
        {offerPlus ? <PlusMenuItem /> : null}
        <MenuItem asChild>
          <Link href="/eventos">
            <CalendarHeart className="size-5" />
            Meus eventos
          </Link>
        </MenuItem>
        <MenuItem asChild>
          <Link href="/configuracoes">
            <Settings className="size-5" />
            Configurações
          </Link>
        </MenuItem>
        <OnboardingMenuItems />
        <MenuItem
          onSelect={() => {
            const form = document.getElementById("logout-form");
            if (form instanceof HTMLFormElement) form.requestSubmit();
          }}
        >
          Sair
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
