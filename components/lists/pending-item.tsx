import { Gift } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Pieces of an item card while the API still reads the store page (status "pending"). Only the
 * parts that have not arrived use them; everything else on the card stays real and usable. They use
 * the shared `.skeleton` look, so the shimmer follows the theme and stops for reduced motion. They
 * are kept apart from item-card.tsx so the public list can use them without importing it.
 */

/** Fills the photo area (the card gives it the photo's aspect ratio) with the loading title. */
export function PendingPhoto() {
  return (
    <div className="skeleton absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center text-muted">
      <Gift className="size-6" aria-hidden />
      <span className="text-sm font-semibold">Buscando informações…</span>
    </div>
  );
}

/** Two title lines inside the card `h3`; screen readers still hear the placeholder name. */
export function PendingName({ name }: { name: string }) {
  return (
    <>
      <span className="sr-only">{name}</span>
      <span aria-hidden className="flex h-full flex-col justify-center gap-2">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-5 w-1/2" />
      </span>
    </>
  );
}

/** Takes the place of the price line, at the height of its `text-2xl` text. */
export function PendingPrice({ className }: { className?: string }) {
  return (
    <p className={cn("flex h-8 items-center", className)}>
      <span className="sr-only">Lendo o preço…</span>
      <Skeleton className="h-7 w-28" />
    </p>
  );
}
