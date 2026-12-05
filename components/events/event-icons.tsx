import {
  Baby,
  Cake,
  Gift,
  HandHeart,
  HeartHandshake,
  PartyPopper,
  PiggyBank,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  secret_santa: Gift,
  cha_de_bebe: Baby,
  aniversario: Cake,
  vaquinha: PiggyBank,
  ajuda: HeartHandshake,
  doacao: HandHeart,
  outro: PartyPopper,
};

/**
 * The icon of a kind of event: the kind itself (`secret_santa`), or the category of a custom
 * event. Used by the event cards and by "Criar evento", so both always match.
 */
export function EventTypeIcon({
  kind,
  category = null,
  className,
}: {
  kind: string;
  category?: string | null;
  className?: string;
}) {
  const Icon = ICONS[kind] ?? (category ? ICONS[category] : undefined) ?? PartyPopper;
  return <Icon aria-hidden className={cn("size-5 shrink-0 text-accent", className)} />;
}
