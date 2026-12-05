"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { ApiError, syncCheckout } from "@/lib/client-api";
import { passTargetHref, retryHref } from "@/lib/plans";

/** A Pix (event passes) can take a while to settle: ask again every few seconds, for about a minute. */
const POLL_MS = 3000;
const POLL_TIMES = 20;

/** Back from Stripe Checkout: asks the API whether the payment went through, then says so. */
export function CheckoutReturn({ sessionId }: { sessionId: string | null }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const result = useQuery({
    queryKey: ["checkout", sessionId],
    queryFn: () => syncCheckout(sessionId ?? ""),
    enabled: sessionId !== null,
    retry: 1,
    refetchInterval: (query) =>
      query.state.data?.pending &&
      !query.state.data.failed &&
      query.state.dataUpdateCount < POLL_TIMES
        ? POLL_MS
        : false,
  });
  const failed = Boolean(result.data?.failed);
  const done = result.data && !result.data.pending && !failed;
  const refreshed = useRef(false);

  useEffect(() => {
    if (!done || refreshed.current) return;
    refreshed.current = true;
    if (result.data?.plan) queryClient.setQueryData(["plan"], result.data.plan);
    void queryClient.invalidateQueries({ queryKey: ["plan"] });
    // The account menu and the settings read the plan from the session.
    router.refresh();
  }, [done, queryClient, result.data, router]);

  // After about a minute it stops asking; the webhook still turns Plus on later. `isFetching` is
  // read on every render so React Query tracks it: the answers are all alike, and the end of the
  // last request is the only change that renders the page again.
  const fetching = result.isFetching;
  const asked = queryClient.getQueryState(["checkout", sessionId])?.dataUpdateCount ?? 0;
  const gaveUp = Boolean(result.data?.pending) && !failed && asked >= POLL_TIMES && !fetching;
  const pixGaveUp = gaveUp && result.data?.method === "pix";

  return (
    <section className="mx-auto w-full max-w-[560px] pb-8">
      <Link href="/plano" className="text-sm font-semibold text-muted">
        Planos
      </Link>
      {sessionId === null ? (
        <>
          <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">
            Pagamento não encontrado
          </h1>
          <p className="mt-3 leading-[1.5] text-muted">
            Este endereço não traz um pagamento. Se você assinou agora, veja o plano nas
            configurações.
          </p>
          <LinksBack />
        </>
      ) : failed && result.data ? (
        <>
          <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">
            O Pix não foi pago
          </h1>
          <p className="mt-3 leading-[1.5] text-muted" role="status">
            O código Pix venceu ou o pagamento não foi concluído. Nada foi cobrado.
          </p>
          <Button asChild className="mt-6">
            <Link href={retryHref(result.data)}>Tentar de novo</Link>
          </Button>
          <LinksBack />
        </>
      ) : done && result.data && result.data.purchase !== "plus" ? (
        <>
          <h1 className="mt-3 flex items-center gap-2 font-display text-[32px] leading-[1.05] font-semibold">
            <CircleCheck aria-hidden className="size-8 text-forest" />
            Evento liberado
          </h1>
          <p className="mt-3 leading-[1.5] text-muted" role="status">
            {result.data.purchase === "pass_santa"
              ? "Obrigado! Este amigo secreto pode ter até 100 pessoas e não ocupa a sua vaga de grupo."
              : result.data.purchase === "pass_event"
                ? "Obrigado! Seu evento está publicado: já dá para mandar o link para os convidados."
                : "Obrigado! Esta lista saiu dos limites do plano grátis por 12 meses."}{" "}
            O recibo chega no seu e-mail.
          </p>
          {passTargetHref(result.data) ? (
            <Button asChild className="mt-6">
              <Link href={passTargetHref(result.data) ?? "/"}>
                {result.data.purchase === "pass_santa"
                  ? "Voltar ao grupo"
                  : result.data.purchase === "pass_event"
                    ? "Voltar ao evento"
                    : "Voltar à lista"}
              </Link>
            </Button>
          ) : (
            <LinksBack />
          )}
        </>
      ) : done ? (
        <>
          <h1 className="mt-3 flex items-center gap-2 font-display text-[32px] leading-[1.05] font-semibold">
            <CircleCheck aria-hidden className="size-8 text-forest" />
            Wishly Plus ativo
          </h1>
          <p className="mt-3 leading-[1.5] text-muted" role="status">
            Obrigado! Os limites do plano grátis não valem mais para você. O recibo chega no seu
            e-mail.
          </p>
          <LinksBack />
        </>
      ) : result.isError ? (
        <>
          <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">
            Não deu para confirmar
          </h1>
          <p className="mt-3 leading-[1.5] text-danger" role="alert">
            {result.error instanceof ApiError
              ? result.error.message
              : "Não foi possível falar com o servidor."}
          </p>
          <p className="mt-2 leading-[1.5] text-muted">
            Se o pagamento foi feito, o Wishly Plus aparece nas configurações em alguns minutos.
          </p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => result.refetch()}>
            Tentar de novo
          </Button>
          <LinksBack />
        </>
      ) : (
        <>
          <h1 className="mt-3 font-display text-[32px] leading-[1.05] font-semibold">
            Confirmando o pagamento
          </h1>
          <p className="mt-3 leading-[1.5] text-muted" role="status">
            {pixGaveUp
              ? "O Pix ainda não foi confirmado. Se você já pagou, ele aparece aqui em alguns minutos. Se não pagou, o código vence em 1 hora e nada é cobrado."
              : gaveUp
                ? "O pagamento ainda não foi confirmado. Assim que for, o Wishly Plus aparece nas configurações."
                : "Estamos esperando a confirmação. Um Pix pode levar alguns instantes."}
          </p>
          {pixGaveUp && result.data ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => result.refetch()}>
                Verificar de novo
              </Button>
              <Button asChild variant="outline">
                <Link href={retryHref(result.data)}>Tentar de novo</Link>
              </Button>
            </div>
          ) : null}
          <LinksBack />
        </>
      )}
    </section>
  );
}

function LinksBack() {
  return (
    <div className="mt-6 flex flex-wrap gap-2">
      <Button asChild>
        <Link href="/">Ir para as listas</Link>
      </Button>
      <Button asChild variant="outline">
        <Link href="/configuracoes#plano">Ver o plano</Link>
      </Button>
    </div>
  );
}
