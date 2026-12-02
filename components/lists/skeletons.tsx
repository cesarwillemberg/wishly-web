import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/*
 * Placeholders shaped like the list screens. Each block copies the size of the real piece it stands
 * for (see lists-home.tsx, item-card.tsx, sidebar.tsx), so the content arrives without anything
 * moving. They are plain `div`s on purpose: tests count `article`, `h3` and links, and a
 * placeholder must never be one of those. No random widths, so server and browser agree.
 */

/** Same columns as `CARD_GRID` in item-card.tsx, kept here so public pages need not import it. */
const CARD_COLUMNS = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,260px),1fr))] gap-4";

/** Same columns as the list cards in lists-home.tsx. */
const LIST_COLUMNS = "grid grid-cols-[repeat(auto-fill,minmax(min(100%,360px),1fr))] gap-4";

/** Which cards a narrow screen skips, so a phone does not render a screenful of hidden work. */
const REVEAL = ["", "hidden sm:block", "hidden lg:block", "hidden lg:block"] as const;

function ListCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex h-full min-h-[190px] flex-col rounded-3xl bg-cream p-5">
        <Skeleton className="h-8 w-3/5" />
        <Skeleton className="mt-3 h-5 w-20" />
        <Skeleton className="mt-5 h-4 w-24" />
        <Skeleton className="mt-2 h-8 w-32" />
        <div className="mt-auto flex items-center justify-between pt-4">
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="size-10" />
        </div>
      </div>
    </div>
  );
}

/** The cards of "Suas listas" while the lists load. */
export function ListGridSkeleton() {
  return (
    <LoadingRegion label="Carregando suas listas" className={cn("mt-5", LIST_COLUMNS)}>
      {REVEAL.map((reveal, index) => (
        <ListCardSkeleton key={index} className={reveal} />
      ))}
    </LoadingRegion>
  );
}

/** One item card, laid out like `ItemCard`. */
export function ItemCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex h-full min-h-min flex-col rounded-3xl bg-cream">
        <Skeleton className="aspect-[155/100] w-full rounded-t-3xl rounded-b-none" />
        <div className="flex min-h-0 flex-1 flex-col p-4">
          <div className="flex h-[2.5em] flex-col justify-center gap-2 text-xl">
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-5 w-1/2" />
          </div>
          <div className="mt-1 flex h-5 items-center">
            <Skeleton className="h-3.5 w-1/3 rounded" />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="mt-auto flex items-center gap-2 pt-3">
            <Skeleton className="h-10 w-24 rounded-full" />
            <Skeleton className="size-10" />
            <Skeleton className="size-10" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** A category heading and a few cards, for the items of a list while they load. */
export function ItemGridSkeleton({ label = "Carregando os itens" }: { label?: string }) {
  return (
    <LoadingRegion label={label} className="mb-6">
      <div className="mb-3 flex h-12 items-center gap-3">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-14 rounded" />
      </div>
      <div className={CARD_COLUMNS}>
        {REVEAL.map((reveal, index) => (
          <ItemCardSkeleton key={index} className={reveal} />
        ))}
      </div>
    </LoadingRegion>
  );
}

/** The entries of the sidebar list while the lists load. */
export function SidebarEntriesSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div aria-hidden className="loading-in">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="mb-1 flex items-center gap-3 rounded-xl px-2.5 py-2.5">
          <Skeleton className="size-8 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Skeleton className="h-4 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/3 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Rows of people or invitations: avatar, two lines, and the control on the right. */
export function MemberRowsSkeleton({ count = 2, label }: { count?: number; label: string }) {
  return (
    <LoadingRegion label={label} className="mt-4 divide-y divide-line">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
        >
          <div className="flex items-center gap-3">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-2/5 rounded" />
              <Skeleton className="h-4 w-3/5 rounded" />
            </div>
          </div>
          <Skeleton className="h-10 w-36 max-sm:w-full" />
        </div>
      ))}
    </LoadingRegion>
  );
}

function AccessSectionSkeleton({ rows }: { rows: number }) {
  return (
    <div className="rounded-3xl bg-cream p-4 sm:p-6">
      <div className="flex items-start gap-3">
        <Skeleton className="mt-1 size-5 shrink-0" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-3/5 rounded" />
        </div>
      </div>
      <div aria-hidden>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="mt-4 flex items-center gap-3 border-t border-line pt-4">
            <Skeleton className="size-9 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-2/5 rounded" />
              <Skeleton className="h-4 w-3/5 rounded" />
            </div>
            <Skeleton className="h-10 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The whole access page (header and two sections) while the list loads. */
export function AccessPageSkeleton() {
  return (
    <LoadingRegion label="Carregando o acesso à lista" className="mt-3 pb-6">
      <Skeleton className="h-4 w-28 rounded" />
      <Skeleton className="mt-2 h-9 w-64 max-w-full" />
      <Skeleton className="mt-3 h-4 w-80 max-w-full rounded" />
      <div className="mt-6 grid gap-4">
        <AccessSectionSkeleton rows={2} />
        <AccessSectionSkeleton rows={1} />
      </div>
    </LoadingRegion>
  );
}

/** The inside of the invitation card (list name, access rows, button) while the preview loads. */
export function InviteBodySkeleton() {
  return (
    <LoadingRegion label="Carregando o convite">
      <Skeleton className="mt-6 h-5 w-4/5 rounded" />
      <Skeleton className="mt-2 h-8 w-3/5" />
      <div className="mt-6 grid gap-4 border-y border-line py-5">
        <div>
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="mt-2 h-5 w-32 rounded" />
        </div>
        <div>
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="mt-2 h-5 w-3/4 rounded" />
        </div>
      </div>
      <Skeleton className="mt-8 h-12 w-full" />
    </LoadingRegion>
  );
}

/** A public list (shared link): title, a heading and a grid of cards, like `PublicList`. */
export function PublicListSkeleton() {
  return (
    <LoadingRegion label="Carregando a lista">
      <Skeleton className="h-4 w-36 rounded" />
      <Skeleton className="mt-2 h-9 w-72 max-w-full" />
      <div className="mt-3 min-h-6" />
      <Skeleton className="mt-6 mb-3 h-7 w-40" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(["", "hidden sm:block", "hidden lg:block"] as const).map((reveal, index) => (
          <ItemCardSkeleton key={index} className={reveal} />
        ))}
      </div>
    </LoadingRegion>
  );
}

/** Labels and fields of a form that waits for its data (item form on /compartilhar). */
export function FormFieldsSkeleton({ label }: { label: string }) {
  return (
    <LoadingRegion label={label} className="px-5 py-5">
      {[0, 1, 2].map((field) => (
        <div key={field} className={field === 0 ? "" : "mt-4"}>
          <Skeleton className="h-4 w-24 rounded" />
          <Skeleton className="mt-2 h-12 w-full" />
        </div>
      ))}
      <Skeleton className="mt-5 h-12 w-full" />
    </LoadingRegion>
  );
}

/** The card of /compartilhar while the lists load: the list picker and the form below it. */
export function ShareCardSkeleton() {
  return (
    <LoadingRegion label="Carregando suas listas" className="overflow-hidden rounded-3xl bg-cream">
      <div className="px-5 pt-5">
        <Skeleton className="mb-2 h-5 w-10 rounded" />
        <Skeleton className="h-12 w-full" />
      </div>
      <div aria-hidden className="px-5 py-5">
        {[0, 1].map((field) => (
          <div key={field} className={field === 0 ? "" : "mt-4"}>
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="mt-2 h-12 w-full" />
          </div>
        ))}
        <Skeleton className="mt-5 h-12 w-full" />
      </div>
    </LoadingRegion>
  );
}
