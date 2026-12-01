import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sem conexão",
  robots: { index: false, follow: false },
};

// Shown by the service worker when a page cannot be reached. It is plain HTML on purpose: it must
// work without any script from the site.
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col justify-center bg-paper px-6 py-16 text-ink">
      <h1 className="font-display text-[32px] leading-[1.05] font-semibold">
        Você está sem conexão
      </h1>
      <p className="mt-3 max-w-md leading-[1.4] text-muted">
        O Wishly precisa de internet para abrir suas listas. Confira a conexão e tente de novo.
      </p>
      {/* A plain link on purpose: the page has no script when it is served from the cache. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/"
        className="mt-6 inline-flex h-12 w-fit items-center rounded-lg bg-accent px-4 font-semibold text-on-accent"
      >
        Tentar de novo
      </a>
    </main>
  );
}
