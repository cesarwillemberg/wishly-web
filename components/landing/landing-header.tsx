import Link from "next/link";

import { Container } from "@/components/landing/parts";
import { ThemeMenu } from "@/components/theme-menu";
import { LANDING_LINKS, LANDING_NAV } from "@/lib/landing";

/** Top bar of the landing page: the wordmark, the section links, the theme and the two actions. */
export function LandingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand pt-[env(safe-area-inset-top)] text-brand-cream">
      <a
        href="#conteudo"
        className="sr-only rounded-lg bg-cream px-4 py-2 font-semibold text-ink focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
      >
        Pular para o conteúdo
      </a>
      <Container className="flex h-16 items-center gap-2">
        {/* No prefetch: `/` is this page now, but the lists once the visitor signs in. */}
        <Link
          href="/"
          prefetch={false}
          className="me-auto rounded font-display text-[28px] leading-none font-semibold italic outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent"
        >
          Wishly
        </Link>
        <nav aria-label="Seções da página" className="me-2 hidden lg:block">
          <ul className="flex items-center gap-1">
            {LANDING_NAV.map((entry) => (
              <li key={entry.href}>
                <a
                  href={entry.href}
                  className="rounded-lg px-3 py-2 text-[15px] font-semibold text-on-ink outline-none hover:bg-white/10 hover:text-brand-cream focus-visible:ring-[1.4px] focus-visible:ring-accent"
                >
                  {entry.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <ThemeMenu />
        <Link
          href={LANDING_LINKS.signIn}
          className="inline-flex h-10 items-center rounded-lg px-3 text-[15px] font-semibold text-brand-cream outline-none hover:bg-white/10 focus-visible:ring-[1.4px] focus-visible:ring-accent"
        >
          Entrar
        </Link>
        <Link
          href={LANDING_LINKS.signUp}
          className="inline-flex h-10 items-center rounded-lg bg-accent px-3 text-[15px] font-semibold whitespace-nowrap text-on-accent outline-none hover:bg-accent/90 focus-visible:ring-[1.4px] focus-visible:ring-brand-cream sm:px-4"
        >
          Criar conta<span className="hidden sm:inline">&nbsp;grátis</span>
        </Link>
      </Container>
    </header>
  );
}
