import {
  Bell,
  Bookmark,
  CircleCheck,
  Contrast,
  FolderTree,
  Puzzle,
  Ruler,
  Share2,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { LandingIcon } from "@/lib/landing";
import { cn } from "@/lib/utils";

export const LANDING_ICONS: Record<LandingIcon, LucideIcon> = {
  bell: Bell,
  bookmark: Bookmark,
  "circle-check": CircleCheck,
  contrast: Contrast,
  "folder-tree": FolderTree,
  puzzle: Puzzle,
  ruler: Ruler,
  share: Share2,
  smartphone: Smartphone,
  wallet: Wallet,
};

/** The page width every landing section shares, with room for the phone's safe areas. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "mx-auto w-full max-w-[1160px] px-6 ps-[max(1.5rem,env(safe-area-inset-left))] pe-[max(1.5rem,env(safe-area-inset-right))]",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Eyebrow({ children, onDark = false }: { children: ReactNode; onDark?: boolean }) {
  return (
    <p
      className={cn(
        "text-xs font-bold tracking-[1.2px] uppercase",
        onDark ? "text-on-ink-muted" : "text-muted",
      )}
    >
      {children}
    </p>
  );
}

/** The title block of a section: eyebrow, h2 and a short line under it. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  children,
  onDark = false,
  className,
}: {
  id: string;
  eyebrow: string;
  title: string;
  children?: ReactNode;
  onDark?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("max-w-[680px]", className)} data-reveal>
      <Eyebrow onDark={onDark}>{eyebrow}</Eyebrow>
      <h2
        id={id}
        className="mt-3 font-display text-[32px] leading-[1.1] font-semibold text-balance sm:text-[40px]"
      >
        {title}
      </h2>
      {children ? (
        <p className={cn("mt-4 text-lg leading-[1.5]", onDark ? "text-on-ink" : "text-muted")}>
          {children}
        </p>
      ) : null}
    </header>
  );
}

const CTA_BASE =
  "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg px-5 text-base font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:ring-offset-2";

/**
 * A link that looks like a button. `primary` is the accent button; `secondary` is the outline one on
 * the paper background and a light outline on the dark brand panels.
 */
export function CtaLink({
  href,
  children,
  variant = "primary",
  onDark = false,
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  onDark?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        CTA_BASE,
        onDark ? "focus-visible:ring-offset-brand" : "focus-visible:ring-offset-paper",
        variant === "primary" && "bg-accent text-on-accent hover:bg-accent/90",
        variant === "secondary" &&
          (onDark
            ? "border border-white/25 text-brand-cream hover:bg-white/10"
            : "border border-control bg-cream text-ink hover:bg-paper"),
        className,
      )}
    >
      {children}
    </Link>
  );
}
