"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { InviteBodySkeleton } from "@/components/lists/skeletons";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { Button } from "@/components/ui/button";
import { PublicApiError } from "@/lib/public-client-api";
import { acceptInvite, ApiError, fetchInvitePreview } from "@/lib/client-api";
import { roleLabel, type InvitePreview } from "@/lib/domain";
import { acceptInviteAndNavigate, inviteErrorMessage, inviteLoginHref } from "@/lib/invite-flow";

type SessionStatus = "anonymous" | "ok" | "unreachable";

function inviteError(error: unknown): string {
  const status = error instanceof ApiError || error instanceof PublicApiError ? error.status : null;
  return inviteErrorMessage(status);
}

/** A reply that says the invite is wrong cannot improve by asking again; a failure or a limit can. */
function canRetryPreview(error: unknown): boolean {
  const status = error instanceof ApiError || error instanceof PublicApiError ? error.status : null;
  return status === null || status === 0 || status === 429 || status >= 500;
}

function formatExpiry(value: string): string | null {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

export function InvitePage({
  token,
  sessionStatus,
}: {
  token: string;
  sessionStatus: SessionStatus;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  // The free plan is full: the API's message, shown with the way to Wishly Plus.
  const [acceptLimit, setAcceptLimit] = useState<string | null>(null);
  const [previewRetry, setPreviewRetry] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchInvitePreview(token)
      .then((result) => {
        if (active) setPreview(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setPreviewError(inviteError(error));
        setPreviewRetry(canRetryPreview(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, attempt]);

  function retryPreview() {
    setPreviewError(null);
    setLoading(true);
    setAttempt((value) => value + 1);
  }

  async function onAccept() {
    setAccepting(true);
    setAcceptError(null);
    setAcceptLimit(null);
    try {
      await acceptInviteAndNavigate(
        token,
        acceptInvite,
        (queryKey) => queryClient.invalidateQueries({ queryKey }),
        (path) => router.push(path),
      );
    } catch (error) {
      if (isPlanLimit(error) && error instanceof ApiError) setAcceptLimit(error.message);
      else setAcceptError(inviteError(error));
    } finally {
      setAccepting(false);
    }
  }

  const loginHref = inviteLoginHref(token);
  const expiry = preview?.expiresAt ? formatExpiry(preview.expiresAt) : null;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-5 py-12">
      <section className="w-full max-w-lg rounded-2xl border border-line bg-cream p-6 shadow-sm sm:p-9">
        <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">Wishly</p>
        <h1 className="mt-3 font-display text-3xl text-ink">Convite para uma lista</h1>

        {loading ? (
          <InviteBodySkeleton />
        ) : previewError ? (
          <div className="mt-6" role="alert">
            <p className="text-base leading-relaxed text-danger">{previewError}</p>
            {previewRetry ? (
              <Button className="mt-4" variant="outline" onClick={retryPreview}>
                Tentar de novo
              </Button>
            ) : null}
          </div>
        ) : preview ? (
          <>
            <p className="mt-6 text-base leading-relaxed text-muted">
              Você foi convidado para colaborar na lista
            </p>
            <h2 className="mt-1 break-words font-display text-2xl text-ink">{preview.listName}</h2>
            <dl className="mt-6 grid gap-4 border-y border-line py-5 text-sm">
              <div>
                <dt className="text-muted">Acesso</dt>
                <dd className="mt-1 font-semibold text-ink">{roleLabel(preview.role)}</dd>
              </div>
              {preview.kind === "email" ? (
                <div>
                  <dt className="text-muted">Validade</dt>
                  <dd className="mt-1 font-semibold text-ink">
                    {expiry
                      ? `Até ${expiry}. Convite individual de uso único.`
                      : "Convite individual com validade limitada e uso único."}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="text-muted">Validade</dt>
                  <dd className="mt-1 font-semibold text-ink">
                    Reutilizável até ser desativado ou substituído.
                  </dd>
                </div>
              )}
            </dl>

            {sessionStatus === "ok" ? (
              <>
                {acceptLimit ? (
                  <PlanLimitNotice message={acceptLimit} className="mt-5" />
                ) : (
                  <p className="mt-5 min-h-6 text-sm text-danger" role="alert">
                    {acceptError ?? ""}
                  </p>
                )}
                <Button className="mt-3 w-full" disabled={accepting} onClick={onAccept}>
                  {accepting ? "Aceitando…" : "Aceitar convite"}
                </Button>
              </>
            ) : sessionStatus === "anonymous" ? (
              <div className="mt-6">
                <p className="text-sm leading-relaxed text-muted">
                  Entre ou crie uma conta para aceitar este convite.
                </p>
                <Button asChild className="mt-4 w-full">
                  <Link href={loginHref}>Entrar ou criar conta</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-6">
                <p className="text-sm leading-relaxed text-danger" role="alert">
                  Não foi possível verificar sua sessão agora. Atualize a página para tentar
                  novamente.
                </p>
                <Button
                  className="mt-4 w-full"
                  variant="outline"
                  onClick={() => window.location.reload()}
                >
                  Atualizar página
                </Button>
              </div>
            )}
          </>
        ) : (
          <p className="mt-6 text-base leading-relaxed text-danger" role="alert">
            Não foi possível carregar este convite.
          </p>
        )}
      </section>
    </main>
  );
}
