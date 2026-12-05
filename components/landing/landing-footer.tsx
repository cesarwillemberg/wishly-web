import Link from "next/link";

import { ConsentPreferencesLink } from "@/components/consent/preferences-link";
import { Container } from "@/components/landing/parts";
import { LANDING_LINKS } from "@/lib/landing";

const LINK =
  "rounded font-semibold text-ink underline-offset-4 outline-none hover:underline focus-visible:ring-[1.4px] focus-visible:ring-accent";

export function LandingFooter() {
  return (
    <footer className="border-t border-line pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Container className="flex flex-col gap-6 pt-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-display text-[26px] leading-none font-semibold italic">Wishly</p>
          <p className="mt-2 text-sm text-muted">Suas listas de desejos, num só lugar.</p>
        </div>
        <nav aria-label="Rodapé">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            <li>
              <Link href={LANDING_LINKS.signIn} className={LINK}>
                Entrar
              </Link>
            </li>
            <li>
              <Link href={LANDING_LINKS.signUp} className={LINK}>
                Criar conta
              </Link>
            </li>
            <li>
              <Link href="/termos" className={LINK}>
                Termos de Uso
              </Link>
            </li>
            <li>
              <Link href="/privacidade" className={LINK}>
                Política de Privacidade
              </Link>
            </li>
            <li>
              <ConsentPreferencesLink className="text-ink" />
            </li>
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
