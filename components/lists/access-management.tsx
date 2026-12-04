"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Link2, Mail, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { AccessPageSkeleton, MemberRowsSkeleton } from "@/components/lists/skeletons";
import { usePageTour } from "@/components/onboarding/onboarding-provider";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { avatarSrc } from "@/lib/account";
import {
  ApiError,
  cancelEmailInvite,
  createEmailInvite,
  createRoleInvite,
  createShare,
  disableRoleInvite,
  fetchEmailInvites,
  fetchLists,
  fetchMembers,
  leaveList,
  regenerateRoleInvite,
  regenerateShare,
  removeMember,
  resendEmailInvite,
  revokeShare,
  updateMemberRole,
} from "@/lib/client-api";
import {
  roleLabel,
  type EmailInvite,
  type EmailInviteResult,
  type ListMember,
  type WishList,
} from "@/lib/domain";
import { TOUR_TARGETS } from "@/lib/onboarding";

type LinkRole = "editor" | "viewer";
type Confirmation =
  | { kind: "cancel-email"; invite: EmailInvite }
  | { kind: "disable-role"; role: LinkRole }
  | { kind: "regenerate-role"; role: LinkRole }
  | { kind: "remove-member"; member: ListMember }
  | { kind: "revoke-share" }
  | { kind: "regenerate-share" }
  | { kind: "leave" };

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof ApiError ? reason.message : fallback;
}

function displayDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

function publicShareUrl(list: WishList): string | null {
  if (list.shortUrl) return list.shortUrl;
  if (list.sharePath) return list.sharePath;
  return list.shareToken ? `/l/${encodeURIComponent(list.shareToken)}` : null;
}

function isSafeLink(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  return /^https?:\/\//i.test(value);
}

export function AccessManagement({ listId }: { listId: string }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [emailRole, setEmailRole] = useState<LinkRole>("editor");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  // `plan` marks a refusal of the free plan, shown with the way to Wishly Plus.
  const [feedback, setFeedback] = useState<{
    kind: "error" | "success";
    text: string;
    plan?: boolean;
  } | null>(null);

  const lists = useQuery({ queryKey: ["lists"], queryFn: fetchLists });
  const list = lists.data?.find((entry) => entry.id === listId) ?? null;
  const isOwner = list?.role === "owner";
  const members = useQuery({
    queryKey: ["list-members", listId],
    queryFn: () => fetchMembers(listId),
    enabled: Boolean(list),
  });
  const emailInvites = useQuery({
    queryKey: ["list-email-invites", listId],
    queryFn: () => fetchEmailInvites(listId),
    enabled: isOwner,
  });

  async function refreshAccess() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["lists"] }),
      queryClient.invalidateQueries({ queryKey: ["list", listId] }),
      queryClient.invalidateQueries({ queryKey: ["list-members", listId] }),
      ...(isOwner
        ? [queryClient.invalidateQueries({ queryKey: ["list-email-invites", listId] })]
        : []),
    ]);
  }

  function rememberList(updated: WishList) {
    queryClient.setQueryData<WishList[]>(["lists"], (current) =>
      current?.map((entry) => (entry.id === listId ? updated : entry)),
    );
    queryClient.setQueryData(["list", listId], (current: { list: WishList | null } | undefined) =>
      current ? { ...current, list: updated } : current,
    );
  }

  function rememberMembers(updated: ListMember[]) {
    queryClient.setQueryData(["list-members", listId], updated);
    queryClient.setQueryData<WishList[]>(["lists"], (current) =>
      current?.map((entry) => (entry.id === listId ? { ...entry, members: updated } : entry)),
    );
    queryClient.setQueryData(["list", listId], (current: { list: WishList | null } | undefined) =>
      current?.list ? { ...current, list: { ...current.list, members: updated } } : current,
    );
  }

  const inviteByEmail = useMutation({
    mutationFn: () => createEmailInvite(listId, email.trim(), emailRole),
    onSuccess: async (result: EmailInviteResult) => {
      setEmail("");
      if (result.kind === "member") {
        setFeedback({ kind: "success", text: "Acesso concedido ao participante." });
        rememberMembers(result.members);
      } else if (result.invite.status === "failed") {
        setFeedback({
          kind: "error",
          text: `O convite para ${result.invite.email} foi criado, mas o e-mail não foi enviado. Tente reenviá-lo.`,
        });
      } else {
        setFeedback({
          kind: "success",
          text: `Convite enviado para ${result.invite.email}.`,
        });
      }
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível enviar o convite."),
        plan: isPlanLimit(reason),
      }),
  });

  const resendInvite = useMutation({
    mutationFn: (inviteId: string) => resendEmailInvite(listId, inviteId),
    onSuccess: async (invite) => {
      setFeedback(
        invite.status === "failed"
          ? {
              kind: "error",
              text: `Não foi possível enviar o convite para ${invite.email}. Tente novamente.`,
            }
          : { kind: "success", text: `Convite reenviado para ${invite.email}.` },
      );
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível reenviar o convite."),
      }),
  });

  const cancelInvite = useMutation({
    mutationFn: (inviteId: string) => cancelEmailInvite(listId, inviteId),
    onSuccess: async () => {
      setConfirmation(null);
      setFeedback({ kind: "success", text: "Convite cancelado." });
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível cancelar o convite."),
      }),
  });

  const changeMemberRole = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: LinkRole }) =>
      updateMemberRole(listId, memberId, role),
    onSuccess: async (updated) => {
      rememberMembers(updated);
      setFeedback({ kind: "success", text: "Papel do participante atualizado." });
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível alterar o papel."),
      }),
  });

  const deleteMember = useMutation({
    mutationFn: (memberId: string) => removeMember(listId, memberId),
    onSuccess: async (updated) => {
      setConfirmation(null);
      rememberMembers(updated);
      setFeedback({ kind: "success", text: "Participante removido da lista." });
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível remover o participante."),
      }),
  });

  const roleLink = useMutation({
    mutationFn: ({
      role,
      action,
    }: {
      role: LinkRole;
      action: "create" | "regenerate" | "disable";
    }) =>
      action === "create"
        ? createRoleInvite(listId, role)
        : action === "regenerate"
          ? regenerateRoleInvite(listId, role)
          : disableRoleInvite(listId, role),
    onSuccess: async (updated, variables) => {
      rememberList(updated);
      setConfirmation(null);
      setFeedback({
        kind: "success",
        text:
          variables.action === "disable"
            ? "Link de convite desativado."
            : variables.action === "regenerate"
              ? "Link de convite renovado."
              : "Link de convite criado.",
      });
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível atualizar o link de convite."),
        plan: isPlanLimit(reason),
      }),
  });

  const publicLink = useMutation({
    mutationFn: (action: "create" | "regenerate" | "revoke") =>
      action === "create"
        ? createShare(listId)
        : action === "regenerate"
          ? regenerateShare(listId)
          : revokeShare(listId),
    onSuccess: async (updated, action) => {
      rememberList(updated);
      setConfirmation(null);
      setFeedback({
        kind: "success",
        text:
          action === "revoke"
            ? "Compartilhamento público desativado."
            : action === "regenerate"
              ? "Link público renovado."
              : "Link público criado.",
      });
      await refreshAccess();
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível atualizar o compartilhamento."),
        plan: isPlanLimit(reason),
      }),
  });

  const leave = useMutation({
    mutationFn: () => leaveList(listId),
    onSuccess: async () => {
      setConfirmation(null);
      queryClient.removeQueries({ queryKey: ["list", listId] });
      queryClient.removeQueries({ queryKey: ["list-members", listId] });
      queryClient.removeQueries({ queryKey: ["list-email-invites", listId] });
      await queryClient.invalidateQueries({ queryKey: ["lists"] });
      router.replace("/");
    },
    onError: (reason) =>
      setFeedback({
        kind: "error",
        text: errorText(reason, "Não foi possível sair da lista."),
      }),
  });

  async function copyLink(label: string, value: string) {
    setFeedback(null);
    try {
      await navigator.clipboard.writeText(new URL(value, window.location.origin).toString());
      setFeedback({ kind: "success", text: `${label} copiado.` });
    } catch {
      setFeedback({
        kind: "error",
        text: "Não foi possível copiar o link. Selecione e copie o endereço exibido.",
      });
    }
  }

  function confirmAction() {
    if (!confirmation) return;
    setFeedback(null);
    switch (confirmation.kind) {
      case "cancel-email":
        cancelInvite.mutate(confirmation.invite.id);
        break;
      case "disable-role":
        roleLink.mutate({ role: confirmation.role, action: "disable" });
        break;
      case "regenerate-role":
        roleLink.mutate({ role: confirmation.role, action: "regenerate" });
        break;
      case "remove-member":
        deleteMember.mutate(confirmation.member.userId);
        break;
      case "revoke-share":
        publicLink.mutate("revoke");
        break;
      case "regenerate-share":
        publicLink.mutate("regenerate");
        break;
      case "leave":
        leave.mutate();
        break;
    }
  }

  const isConfirming =
    cancelInvite.isPending ||
    roleLink.isPending ||
    deleteMember.isPending ||
    publicLink.isPending ||
    leave.isPending;
  const roleInviteBusy = roleLink.isPending;
  const shareBusy = publicLink.isPending;
  const roleInviteUrls: Record<LinkRole, string | null> = {
    editor: list?.inviteEditorUrl ?? null,
    viewer: list?.inviteViewerUrl ?? null,
  };
  const activeShareUrl = list ? publicShareUrl(list) : null;

  // "Ver tour" in the account menu and the sharing tutorial of the checklist run here. Nothing
  // starts on first sight of the page, so someone who already shares lists is not interrupted.
  usePageTour(
    "access",
    list?.role ?? null,
    Boolean(list) && !members.isPending && confirmation == null,
    {
      auto: false,
    },
  );

  if (lists.isPending) {
    return <AccessPageSkeleton />;
  }

  if (lists.isError || !list) {
    return (
      <section className="mt-4 rounded-3xl bg-cream p-5" aria-labelledby="access-error-title">
        <h1 id="access-error-title" className="font-display text-2xl font-semibold">
          Não foi possível abrir o acesso
        </h1>
        <p className="mt-2 text-muted" role="alert">
          {lists.isError
            ? errorText(lists.error, "Tente novamente em instantes.")
            : "A lista não existe ou você não tem acesso a ela."}
        </p>
        {lists.isError ? (
          <Button type="button" className="mt-4" variant="outline" onClick={() => lists.refetch()}>
            Tentar de novo
          </Button>
        ) : null}
      </section>
    );
  }

  return (
    <div className="pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mt-3">
        <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">Acesso à lista</p>
        <h1 className="mt-1 break-words font-display text-[32px] leading-[1.05] font-semibold">
          {list.name}
        </h1>
        <p className="mt-2 text-sm text-muted">
          Gerencie quem participa e os links usados para acessar esta lista.
        </p>
      </header>

      {feedback?.plan ? (
        <PlanLimitNotice message={feedback.text} className="mt-4" />
      ) : feedback ? (
        <p
          className={`mt-4 rounded-xl p-3 text-sm ${
            feedback.kind === "error" ? "bg-danger/10 text-danger" : "bg-forest/10 text-forest"
          }`}
          role={feedback.kind === "error" ? "alert" : "status"}
          aria-live={feedback.kind === "error" ? "assertive" : "polite"}
        >
          {feedback.text}
        </p>
      ) : null}

      <div className="mt-6 grid gap-4">
        <section
          className="rounded-3xl bg-cream p-4 sm:p-6"
          aria-labelledby="members-title"
          data-tour={TOUR_TARGETS.members}
        >
          <div className="flex items-start gap-3">
            <Users aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <h2 id="members-title" className="font-display text-2xl font-semibold">
                Participantes
              </h2>
              <p className="mt-1 text-sm text-muted">
                {isOwner
                  ? "Defina o nível de acesso ou remova participantes."
                  : "Confira quem tem acesso à lista."}
              </p>
            </div>
          </div>
          {members.isPending ? (
            <MemberRowsSkeleton count={2} label="Carregando participantes" />
          ) : members.isError ? (
            <div className="mt-4" role="alert">
              <p className="text-sm text-danger">
                {errorText(members.error, "Não foi possível carregar os participantes.")}
              </p>
              <Button
                type="button"
                className="mt-2"
                size="sm"
                variant="ghost"
                onClick={() => members.refetch()}
              >
                Tentar de novo
              </Button>
            </div>
          ) : members.data?.length ? (
            <ul className="mt-4 divide-y divide-line">
              {members.data.map((member) => (
                <li
                  key={member.userId}
                  className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={member.label || member.email}
                      src={avatarSrc({
                        id: member.userId,
                        hasAvatar: member.hasAvatar,
                        avatarAt: member.avatarAt,
                      })}
                    />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {member.label || member.email || "Participante"}
                      </p>
                      {member.email ? (
                        <p className="mt-0.5 truncate text-sm text-muted">{member.email}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner && member.role !== "owner" ? (
                      <>
                        <label className="sr-only" htmlFor={`role-${member.userId}`}>
                          Papel de {member.label || member.email || "participante"}
                        </label>
                        <select
                          id={`role-${member.userId}`}
                          value={member.role === "editor" ? "editor" : "viewer"}
                          disabled={changeMemberRole.isPending}
                          onChange={(event) => {
                            setFeedback(null);
                            changeMemberRole.mutate({
                              memberId: member.userId,
                              role: event.target.value as LinkRole,
                            });
                          }}
                          className="h-10 min-w-36 rounded-lg border border-control bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent disabled:opacity-55"
                        >
                          <option value="editor">Pode editar</option>
                          <option value="viewer">Só pode ver</option>
                        </select>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          aria-label={`Remover ${member.label || member.email || "participante"}`}
                          disabled={deleteMember.isPending}
                          onClick={() => setConfirmation({ kind: "remove-member", member })}
                        >
                          Remover
                        </Button>
                      </>
                    ) : (
                      <span className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold">
                        {roleLabel(member.role)}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-2xl bg-surface p-4 text-sm text-muted">
              Ainda não há participantes adicionais nesta lista.
            </p>
          )}
        </section>

        {isOwner ? (
          <section
            className="rounded-3xl bg-cream p-4 sm:p-6"
            aria-labelledby="email-invites-title"
            data-tour={TOUR_TARGETS.emailInvite}
          >
            <div className="flex items-start gap-3">
              <Mail aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
              <div>
                <h2 id="email-invites-title" className="font-display text-2xl font-semibold">
                  Convidar por e-mail
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Convide alguém diretamente; endereços de contas existentes recebem acesso na hora.
                </p>
              </div>
            </div>
            <form
              className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
              onSubmit={(event) => {
                event.preventDefault();
                setFeedback(null);
                inviteByEmail.mutate();
              }}
            >
              <div>
                <label htmlFor="invite-email" className="mb-1.5 block text-sm font-semibold">
                  E-mail
                </label>
                <Input
                  id="invite-email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={320}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="nome@exemplo.com"
                  disabled={inviteByEmail.isPending}
                />
              </div>
              <div>
                <label htmlFor="invite-role" className="mb-1.5 block text-sm font-semibold">
                  Permissão
                </label>
                <select
                  id="invite-role"
                  value={emailRole}
                  onChange={(event) => setEmailRole(event.target.value as LinkRole)}
                  disabled={inviteByEmail.isPending}
                  className="h-12 w-full rounded-lg border border-control bg-surface px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent disabled:opacity-55"
                >
                  <option value="editor">Pode editar</option>
                  <option value="viewer">Só pode ver</option>
                </select>
              </div>
              <Button type="submit" className="self-end" disabled={inviteByEmail.isPending}>
                {inviteByEmail.isPending ? "Enviando…" : "Convidar"}
              </Button>
            </form>

            <div className="mt-6 border-t border-line pt-4">
              <h3 className="font-semibold">Convites individuais</h3>
              {emailInvites.isPending ? (
                <MemberRowsSkeleton count={1} label="Carregando convites" />
              ) : emailInvites.isError ? (
                <div className="mt-3" role="alert">
                  <p className="text-sm text-danger">
                    {errorText(emailInvites.error, "Não foi possível carregar os convites.")}
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="mt-2"
                    onClick={() => emailInvites.refetch()}
                  >
                    Tentar de novo
                  </Button>
                </div>
              ) : emailInvites.data?.length ? (
                <ul className="mt-2 divide-y divide-line">
                  {emailInvites.data.map((invite) => (
                    <li
                      key={invite.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="break-all font-semibold">{invite.email}</p>
                        <p className="mt-1 text-sm text-muted">
                          {roleLabel(invite.role)} · expira em {displayDate(invite.expiresAt)}
                        </p>
                        <p
                          className={`mt-1 text-xs font-semibold ${
                            invite.status === "failed" ? "text-danger" : "text-muted"
                          }`}
                        >
                          {invite.status === "failed" ? "Falha no envio" : "Aguardando aceitação"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={resendInvite.isPending}
                          onClick={() => {
                            setFeedback(null);
                            resendInvite.mutate(invite.id);
                          }}
                        >
                          Reenviar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={cancelInvite.isPending}
                          onClick={() => setConfirmation({ kind: "cancel-email", invite })}
                        >
                          Cancelar convite
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 rounded-2xl bg-surface p-4 text-sm text-muted">
                  Nenhum convite individual pendente.
                </p>
              )}
            </div>
          </section>
        ) : null}

        <section
          className="rounded-3xl bg-cream p-4 sm:p-6"
          aria-labelledby="role-links-title"
          data-tour={TOUR_TARGETS.roleLinks}
        >
          <div className="flex items-start gap-3">
            <Link2 aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
            <div>
              <h2 id="role-links-title" className="font-display text-2xl font-semibold">
                Links de convite
              </h2>
              <p className="mt-1 text-sm text-muted">
                Links genéricos permitem que uma pessoa autenticada entre com a permissão indicada.
              </p>
            </div>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {(["editor", "viewer"] as const).map((role) => (
              <LinkPanel
                key={role}
                title={role === "editor" ? "Pode editar" : "Só pode ver"}
                url={roleInviteUrls[role]}
                canManage={isOwner}
                busy={roleInviteBusy}
                onCopy={() => {
                  const url = roleInviteUrls[role];
                  if (url) void copyLink("Link de convite", url);
                }}
                onCreate={() => {
                  setFeedback(null);
                  roleLink.mutate({ role, action: "create" });
                }}
                onDisable={() => setConfirmation({ kind: "disable-role", role })}
                onRenew={() => setConfirmation({ kind: "regenerate-role", role })}
              />
            ))}
          </div>
        </section>

        <section
          className="rounded-3xl bg-cream p-4 sm:p-6"
          aria-labelledby="public-share-title"
          data-tour={TOUR_TARGETS.publicShare}
        >
          <div className="flex items-start gap-3">
            <Link2 aria-hidden="true" className="mt-1 size-5 shrink-0 text-accent" />
            <div>
              <h2 id="public-share-title" className="font-display text-2xl font-semibold">
                Compartilhamento público
              </h2>
              <p className="mt-1 text-sm text-muted">
                Quem tiver o link pode ver os itens compartilhados da lista.
              </p>
            </div>
          </div>
          <div className="mt-4">
            <LinkPanel
              title="Link público"
              url={activeShareUrl}
              canManage={isOwner}
              busy={shareBusy}
              onCopy={() => {
                if (activeShareUrl) void copyLink("Link público", activeShareUrl);
              }}
              onCreate={() => {
                setFeedback(null);
                publicLink.mutate("create");
              }}
              onDisable={() => setConfirmation({ kind: "revoke-share" })}
              onRenew={() => setConfirmation({ kind: "regenerate-share" })}
            />
          </div>
        </section>

        {!isOwner ? (
          <section
            className="rounded-3xl border border-line bg-cream p-4 sm:p-6"
            data-tour={TOUR_TARGETS.leave}
          >
            <h2 className="font-display text-xl font-semibold">Sair da lista</h2>
            <p className="mt-1 text-sm text-muted">
              Você perderá o acesso compartilhado a esta lista.
            </p>
            <Button
              type="button"
              variant="danger"
              className="mt-4"
              disabled={leave.isPending}
              onClick={() => setConfirmation({ kind: "leave" })}
            >
              Sair da lista
            </Button>
          </section>
        ) : null}
      </div>

      <Modal
        open={confirmation != null}
        title="Confirmar ação"
        onClose={() => {
          if (!isConfirming) setConfirmation(null);
        }}
      >
        {feedback?.kind === "error" ? (
          <p className="mb-3 rounded-xl bg-danger/10 p-3 text-sm text-danger" role="alert">
            {feedback.text}
          </p>
        ) : null}
        <h2 className="font-display text-2xl font-semibold">
          {confirmation?.kind === "cancel-email"
            ? "Cancelar convite?"
            : confirmation?.kind === "disable-role"
              ? `Desativar link de convite para ${confirmation.role === "editor" ? "editores" : "leitores"}?`
              : confirmation?.kind === "regenerate-role"
                ? `Renovar link de convite para ${confirmation.role === "editor" ? "editores" : "leitores"}?`
                : confirmation?.kind === "remove-member"
                  ? `Remover ${confirmation.member.label || confirmation.member.email || "participante"}?`
                  : confirmation?.kind === "revoke-share"
                    ? "Desativar o link público?"
                    : confirmation?.kind === "regenerate-share"
                      ? "Renovar o link público?"
                      : "Sair desta lista?"}
        </h2>
        <p className="mt-2 text-sm text-muted">
          {confirmation?.kind === "cancel-email"
            ? `O convite para ${confirmation.invite.email} deixará de funcionar.`
            : confirmation?.kind === "disable-role"
              ? "Quem ainda não aceitou não poderá usar este link."
              : confirmation?.kind === "regenerate-role"
                ? "O endereço atual deixará de funcionar e um novo link será criado."
                : confirmation?.kind === "remove-member"
                  ? "Esta pessoa perderá o acesso compartilhado à lista."
                  : confirmation?.kind === "revoke-share"
                    ? "O link atual deixará de abrir a lista."
                    : confirmation?.kind === "regenerate-share"
                      ? "O endereço atual deixará de funcionar e um novo link será criado."
                      : "Você perderá o acesso compartilhado à lista."}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            disabled={isConfirming}
            onClick={() => setConfirmation(null)}
          >
            Voltar
          </Button>
          <Button type="button" variant="danger" disabled={isConfirming} onClick={confirmAction}>
            {isConfirming ? "Aguarde…" : "Confirmar"}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function LinkPanel({
  title,
  url,
  canManage,
  busy,
  onCopy,
  onCreate,
  onDisable,
  onRenew,
}: {
  title: string;
  url: string | null;
  canManage: boolean;
  busy: boolean;
  onCopy: () => void;
  onCreate: () => void;
  onDisable: () => void;
  onRenew: () => void;
}) {
  const safeLink = url ? isSafeLink(url) : false;
  const externalLink = url ? /^https?:\/\//i.test(url) : false;

  return (
    <article className="min-w-0 rounded-2xl bg-surface p-4">
      <h3 className="font-semibold">{title}</h3>
      {url ? (
        <>
          <div className="mt-3 flex min-w-0 gap-2">
            <Input
              aria-label={title}
              readOnly
              value={url}
              onFocus={(event) => event.currentTarget.select()}
              className="min-w-0 text-sm"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={`Copiar ${title}`}
              onClick={onCopy}
            >
              <Copy aria-hidden="true" />
              <span className="hidden sm:inline">Copiar</span>
            </Button>
          </div>
          <a
            href={safeLink ? url : undefined}
            target={externalLink ? "_blank" : undefined}
            rel={externalLink ? "noreferrer" : undefined}
            className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent"
          >
            {safeLink ? "Abrir link" : "Endereço indisponível"}
          </a>
          {canManage ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={onRenew}>
                Renovar link
              </Button>
              <Button type="button" size="sm" variant="danger" disabled={busy} onClick={onDisable}>
                Desativar
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p className="mt-2 text-sm text-muted">
            {canManage ? "Este link ainda não está ativo." : "Nenhum link ativo no momento."}
          </p>
          {canManage ? (
            <Button type="button" size="sm" className="mt-3" disabled={busy} onClick={onCreate}>
              Criar link
            </Button>
          ) : null}
        </>
      )}
    </article>
  );
}
