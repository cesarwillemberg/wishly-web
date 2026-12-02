import Link from "next/link";

import { RetryButton } from "@/components/retry-button";
import { Skeleton } from "@/components/ui/skeleton";

export function Soon({ title, body }: { title: string; body: string }) {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <h1 className="font-display text-[32px] leading-[1.05] font-semibold">{title}</h1>
      <div className="mt-4 rounded-3xl bg-cream p-5 leading-[1.4] text-muted">{body}</div>
    </section>
  );
}

export function PublicSoon({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="bg-brand px-6 pt-[env(safe-area-inset-top)] ps-[max(1.5rem,env(safe-area-inset-left))] pe-[max(1.5rem,env(safe-area-inset-right))]">
        <div className="flex h-16 items-center">
          <Link
            href="/"
            className="font-display text-[32px] leading-none font-semibold text-brand-cream italic"
          >
            Wishly
          </Link>
        </div>
      </header>
      <main className="flex-1 px-6 py-8 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <Soon title={title} body={body} />
        <p className="mx-auto mt-4 w-full max-w-3xl">
          <Link href="/entrar" className="font-semibold text-accent">
            Entrar
          </Link>
        </p>
      </main>
    </div>
  );
}

/**
 * First screen of every signed-in page, shown while the session is read on the server. It is the
 * paper color of the app (also the browser's theme color), so the hand-over to the real page is a
 * fade and not a flash. The mark appears after a short delay: when the session answers quickly,
 * only the plain background is ever seen. Pure CSS, so it works before any script has loaded.
 */
export function AppSplash() {
  return (
    <div
      data-app-splash
      role="status"
      aria-busy="true"
      className="grid min-h-dvh place-items-center bg-paper px-6 text-ink"
    >
      <span className="sr-only">Carregando o Wishly</span>
      <div aria-hidden className="loading-in flex flex-col items-center gap-5">
        <span className="font-display text-[56px] leading-none font-semibold text-ink italic">
          Wishly
        </span>
        <Skeleton className="h-1 w-24 rounded-full" />
      </div>
    </div>
  );
}

export function Unreachable({ message }: { message: string }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper px-6 py-16 text-ink">
      <h1 className="font-display text-[32px] leading-[1.05] font-semibold">
        Não foi possível entrar
      </h1>
      <p className="mt-3 max-w-md leading-[1.4] text-muted">{message}</p>
      <RetryButton />
    </div>
  );
}
