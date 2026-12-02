import { ModalFrame } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Stands in for a dialog whose code is still downloading (see lazy-dialogs.tsx). It has the frame of
 * the real dialog, so the sheet is already on screen and only its content changes when it arrives.
 */
export function DialogSkeleton({
  title = "Carregando",
  rows = 3,
}: {
  title?: string;
  rows?: number;
}) {
  return (
    <ModalFrame title={title} busy>
      <span role="status" className="sr-only">
        {title}
      </span>
      <div aria-hidden>
        <Skeleton className="h-8 w-48" />
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="mt-4">
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="mt-2 h-12 w-full" />
          </div>
        ))}
        <div className="mt-5 flex justify-end gap-2">
          <Skeleton className="h-12 w-24" />
          <Skeleton className="h-12 w-28" />
        </div>
      </div>
    </ModalFrame>
  );
}
