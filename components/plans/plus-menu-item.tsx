"use client";

import { useQuery } from "@tanstack/react-query";
import { Crown } from "lucide-react";
import Link from "next/link";

import { MenuItem } from "@/components/ui/dropdown-menu";
import { fetchPlan } from "@/lib/client-api";
import { offerPlus } from "@/lib/plans";

/**
 * Whether the account menus offer Plus. Call it in the component that owns the `Menu`: the menu
 * content mounts only when it opens, so a query started there would make the item pop in late.
 * While the plan loads or when it fails, nothing is offered.
 */
export function usePlusOffer(): boolean {
  const plan = useQuery({ queryKey: ["plan"], queryFn: fetchPlan, staleTime: 30_000 });
  return offerPlus(plan.data);
}

/** "Wishly Plus" at the top of an account menu. `onLeave` closes a drawer holding the menu. */
export function PlusMenuItem({ onLeave }: { onLeave?: () => void }) {
  return (
    <MenuItem asChild className="font-semibold text-accent">
      <Link href="/plano" onClick={onLeave}>
        <Crown className="size-5" />
        Wishly Plus
      </Link>
    </MenuItem>
  );
}
