"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Copy,
  Gift,
  MessageCircle,
  MoreVertical,
  Pencil,
  Plus,
  Shuffle,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type FormEvent } from "react";

import { useSessionUser } from "@/components/app-shell";
import { SANTA_GROUPS_KEY } from "@/components/secret-santa/groups-page";
import { EVENTS_KEY } from "@/lib/events";
import { ExclusionsEditor, type ExclusionPair } from "@/components/secret-santa/exclusions-editor";
import { GroupDetailsDialog } from "@/components/secret-santa/group-details-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/dropdown-menu";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { EventPass } from "@/components/plans/event-pass";
import { isPlanLimit, PlanLimitNotice } from "@/components/plans/plan-limit";
import { Modal } from "@/components/ui/modal";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import {
  ApiError,
  addSantaParticipant,
  deleteSantaGroup,
  drawSantaGroup,
  fetchSantaGroup,
  releaseSantaParticipant,
  removeSantaParticipant,
  renameSantaParticipant,
  reopenSantaGroup,
  replaceSantaExclusions,
  setOwnSantaParticipant,
  updateSantaGroup,
} from "@/lib/client-api";
import {
  MAX_NAME,
  MAX_PARTICIPANTS,
  budgetLabel,
  deleteNotice,
  formatEventDate,
  groupLink,
  inviteMessage,
  nameKey,
  notViewed,
  participantStatus,
  remindMessage,
  waMeHref,
  type OrganizerGroup,
  type OrganizerParticipant,
} from "@/lib/secret-santa";
import { cn } from "@/lib/utils";

// `plan` marks a refusal of the free plan, shown with the way to Wishly Plus.
type Feedback = { kind: "error" | "success" | "info"; text: string; plan?: boolean };
type Confirmation =
  | { kind: "draw" | "redraw" | "reopen" | "delete" }
  | { kind: "release" | "remove"; person: OrganizerParticipant };

const noSubscription = () => () => {};

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof ApiError ? reason.message : fallback;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function santaGroupKey(id: string) {
  return ["santa-group", id] as const;
}

/** The organizer's panel: invite, follow who joined, draw. It never shows who drew whom. */
export function OrganizerPanel({ groupId }: { groupId: string }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const user = useSessionUser();
  const key = santaGroupKey(groupId);
  const query = useQuery({ queryKey: key, queryFn: () => fetchSantaGroup(groupId) });
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [editing, setEditing] = useState(false);
  const [renaming, setRenaming] = useState<OrganizerParticipant | null>(null);
  const [newName, setNewName] = useState("");

  const act = useMutation({
    mutationFn: (run: () => Promise<OrganizerGroup>) => run(),
    onSuccess: (group) => {
      queryClient.setQueryData(key, group);
      void queryClient.invalidateQueries({ queryKey: SANTA_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
    },
  });

  async function apply(
    run: () => Promise<OrganizerGroup>,
    {
      success,
      fallback,
    }: { success?: string | ((group: OrganizerGroup) => string); fallback: string },
  ): Promise<boolean> {
    setFeedback(null);
    try {
      const group = await act.mutateAsync(run);
      const text = typeof success === "function" ? success(group) : success;
      if (text) setFeedback({ kind: "success", text });
      return true;
    } catch (reason) {
      setFeedback({ kind: "error", text: errorText(reason, fallback), plan: isPlanLimit(reason) });
      if (reason instanceof ApiError && reason.status === 409) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      return false;
    }
  }

  const remove = useMutation({
    mutationFn: () => deleteSantaGroup(groupId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: SANTA_GROUPS_KEY });
      void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
      router.push("/amigo-secreto");
    },
  });

  if (query.isPending) {
    return (
      <LoadingRegion label="Carregando o grupo" className="mx-auto w-full max-w-[720px]">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-4 h-9 w-64" />
        <Skeleton className="mt-6 h-28 w-full rounded-2xl" />
        <Skeleton className="mt-4 h-64 w-full rounded-2xl" />
      </LoadingRegion>
    );
  }
  if (query.isError) {
    const gone = query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="mx-auto w-full max-w-[720px]">
        <BackLink />
        <LoadError
          className="mt-6"
          message={
            gone
              ? "Esse grupo não existe mais."
              : errorText(query.error, "Não foi possível carregar o grupo.")
          }
          onRetry={gone ? undefined : () => void query.refetch()}
        />
      </div>
    );
  }

  const group = query.data;
  const drawn = group.status === "drawn";
  const link = origin ? groupLink(origin, group.slug) : "";
  const joined = group.participants.filter((person) => person.claimed).length;
  const total = group.participants.length;
  const budget = budgetLabel(group.budgetMinCents, group.budgetMaxCents);
  const busy = act.isPending;
  const missing = notViewed(group);
  const mine = group.participants.find((person) => person.isMe) ?? null;
  const accountNameTaken = group.participants.some(
    (person) => nameKey(person.name) === nameKey(user.name),
  );

  async function tie(participantId: string | null) {
    await apply(() => setOwnSantaParticipant(group.id, participantId), {
      success: participantId
        ? "Pronto: você participa por esse nome."
        : "Você não participa mais por esse nome.",
      fallback: "Não foi possível salvar.",
    });
  }

  async function includeMe() {
    const name = user.name.trim();
    if (!name) return;
    await apply(
      async () => {
        const added = await addSantaParticipant(group.id, name);
        const person = added.participants.find((entry) => nameKey(entry.name) === nameKey(name));
        return person ? setOwnSantaParticipant(group.id, person.id) : added;
      },
      { success: "Pronto: você está no grupo.", fallback: "Não foi possível incluir você." },
    );
  }

  async function confirm() {
    if (!confirmation) return;
    const current = confirmation;
    if (current.kind === "delete") {
      remove.mutate();
      return;
    }
    let ok = false;
    if (current.kind === "draw" || current.kind === "redraw") {
      ok = await apply(
        () => drawSantaGroup(group.id, group.drawVersion, current.kind === "redraw"),
        {
          success: (drawnGroup) =>
            (current.kind === "redraw"
              ? "Sorteio refeito. Avise a turma."
              : "Sorteio feito. Agora é só avisar a turma.") +
            (drawnGroup.relaxed ? " Com essas restrições não deu para evitar troca direta." : ""),
          fallback: "Não foi possível sortear.",
        },
      );
    } else if (current.kind === "reopen") {
      ok = await apply(() => reopenSantaGroup(group.id), {
        success: "Grupo reaberto. Edite e sorteie de novo.",
        fallback: "Não foi possível reabrir.",
      });
    } else if ("person" in current) {
      const { person } = current;
      ok =
        current.kind === "release"
          ? await apply(() => releaseSantaParticipant(group.id, person.id), {
              success: `O nome ${person.name} está livre para ser escolhido de novo.`,
              fallback: "Não foi possível liberar o nome.",
            })
          : await apply(() => removeSantaParticipant(group.id, person.id), {
              success: `${person.name} saiu do grupo.`,
              fallback: "Não foi possível tirar a pessoa.",
            });
    }
    if (ok || current.kind === "draw" || current.kind === "redraw") setConfirmation(null);
  }

  async function addPerson(event: FormEvent) {
    event.preventDefault();
    const name = newName.trim();
    if (!name) return;
    if (
      await apply(() => addSantaParticipant(group.id, name), {
        fallback: "Não foi possível incluir a pessoa.",
      })
    ) {
      setNewName("");
    }
  }

  const confirmText: Record<
    Confirmation["kind"],
    { title: string; description: string; label: string }
  > = {
    draw: {
      title: "Sortear agora?",
      description:
        "Cada pessoa vê só quem tirou, no próprio aparelho. Ninguém vê o resultado dos outros, nem você.",
      label: "Sortear",
    },
    redraw: {
      title: "Sortear de novo?",
      description:
        "Todo mundo vai tirar de novo, e quem já viu o resultado recebe um aviso de que o sorteio foi refeito.",
      label: "Sortear de novo",
    },
    reopen: {
      title: "Reabrir para editar?",
      description: "O sorteio atual é desfeito. Depois de editar, sorteie de novo.",
      label: "Reabrir",
    },
    delete: {
      title: "Excluir este grupo?",
      description:
        "O grupo, os nomes, as listas de desejos e o sorteio são apagados para todo mundo.",
      label: "Excluir grupo",
    },
    release: {
      title: "Liberar este nome?",
      description:
        "Quem escolheu esse nome sai do grupo neste aparelho e o nome volta para a lista. A lista de desejos fica.",
      label: "Liberar nome",
    },
    remove: {
      title: "Tirar esta pessoa?",
      description: "O nome, as restrições e a lista de desejos dela são apagados.",
      label: "Tirar do grupo",
    },
  };
  const confirmCopy = confirmation ? confirmText[confirmation.kind] : null;

  return (
    <div className="mx-auto w-full max-w-[720px] pb-10">
      <BackLink />
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[32px] leading-[1.05] font-semibold break-words">
            {group.name}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {group.eventAt ? formatEventDate(group.eventAt) : "Data a combinar"}
            {" · "}
            {budget ?? "Valor a combinar"}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil />
          Editar dados
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted">
        {deleteNotice(group.deleteAfter, Boolean(group.eventAt))}
      </p>
      <EventPass kind="santa" targetId={group.id} className="mt-3" />

      {feedback?.plan ? (
        <PlanLimitNotice message={feedback.text} className="mt-4" />
      ) : feedback ? (
        <FormAlert kind={feedback.kind} className="mt-4">
          {feedback.text}
        </FormAlert>
      ) : null}

      <section aria-labelledby="santa-mine" className="mt-5 rounded-2xl bg-cream p-5">
        <h2 id="santa-mine" className="text-lg font-semibold">
          {mine ? "Sua parte" : "Você participa?"}
        </h2>
        {mine ? (
          <>
            <p className="mt-1 text-sm text-muted">
              Você está no grupo como <strong className="text-ink">{mine.name}</strong> e entra pela
              sua conta, sem link. O que você tirou aparece só para você.
            </p>
            <Button asChild variant="outline" className="mt-3 w-full sm:w-auto">
              <Link href={`/g/${group.slug}`}>
                <Gift />
                {drawn ? "Ver quem eu tirei" : "Abrir minha parte"}
              </Link>
            </Button>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted">
              Se você também está no sorteio, toque em “Esse sou eu” no seu nome, nas opções de cada
              pessoa.
            </p>
            {!drawn && !accountNameTaken && total < MAX_PARTICIPANTS ? (
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full sm:w-auto"
                disabled={busy}
                onClick={() => void includeMe()}
              >
                <Plus />
                Incluir meu nome ({user.name})
              </Button>
            ) : null}
          </>
        )}
      </section>

      <section aria-labelledby="santa-invite" className="mt-5 rounded-2xl bg-cream p-5">
        <h2 id="santa-invite" className="text-lg font-semibold">
          Convide a turma
        </h2>
        <p className="mt-1 text-sm text-muted">
          Cada pessoa abre o link e toca no próprio nome. Ninguém precisa de conta.
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button asChild className="sm:flex-1">
            <a
              href={link ? waMeHref(inviteMessage(group.name, link)) : "#"}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle />
              Convidar pelo WhatsApp
            </a>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              setFeedback(
                (await copy(link))
                  ? { kind: "success", text: "Link copiado." }
                  : { kind: "error", text: "Não foi possível copiar. Selecione o link abaixo." },
              );
            }}
          >
            <Copy />
            Copiar link
          </Button>
        </div>
        <p className="mt-3 text-sm break-all text-muted" data-testid="santa-link">
          {link}
        </p>
      </section>

      <section aria-labelledby="santa-people" className="mt-5 rounded-2xl bg-cream p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="santa-people" className="text-lg font-semibold">
            Pessoas
          </h2>
          <p className="text-sm font-semibold">
            {joined} de {total} já entraram
          </p>
        </div>
        {total === 0 ? (
          <p className="mt-3 text-sm text-muted">Ninguém ainda. Inclua os nomes ou mande o link.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {group.participants.map((person) => (
              <li key={person.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {person.name}
                    {person.isMe ? (
                      <span className="ms-2 rounded-full bg-accent/10 px-2 py-0.5 text-xs text-accent">
                        Você
                      </span>
                    ) : null}
                  </p>
                  <p className="text-sm text-muted">
                    {participantStatus(person, drawn)}
                    {person.hasWishlist ? " · Tem lista" : ""}
                  </p>
                </div>
                <Menu>
                  <MenuTrigger
                    aria-label={`Opções de ${person.name}`}
                    className="flex size-12 shrink-0 items-center justify-center rounded-xl text-muted outline-none hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent"
                  >
                    <MoreVertical className="size-5" />
                  </MenuTrigger>
                  <MenuContent align="end">
                    <MenuItem onSelect={() => setRenaming(person)}>Renomear</MenuItem>
                    {person.isMe ? (
                      <MenuItem onSelect={() => void tie(null)}>Não sou eu</MenuItem>
                    ) : !person.claimed ? (
                      <MenuItem onSelect={() => void tie(person.id)}>Esse sou eu</MenuItem>
                    ) : null}
                    {person.claimed && !person.isMe ? (
                      <MenuItem onSelect={() => setConfirmation({ kind: "release", person })}>
                        Liberar nome
                      </MenuItem>
                    ) : null}
                    {!drawn ? (
                      <MenuItem
                        className="text-danger data-[highlighted]:bg-danger/10"
                        onSelect={() => setConfirmation({ kind: "remove", person })}
                      >
                        Tirar do grupo
                      </MenuItem>
                    ) : null}
                  </MenuContent>
                </Menu>
              </li>
            ))}
          </ul>
        )}
        {!drawn ? (
          <form className="mt-4 flex items-end gap-2" onSubmit={addPerson}>
            <Field id="santa-add" label="Incluir pessoa" className="flex-1">
              {(control) => (
                <Input
                  {...control}
                  value={newName}
                  maxLength={MAX_NAME}
                  autoComplete="off"
                  disabled={busy || total >= MAX_PARTICIPANTS}
                  onChange={(event) => setNewName(event.target.value)}
                />
              )}
            </Field>
            <Button
              type="submit"
              size="icon"
              variant="outline"
              aria-label="Incluir"
              disabled={busy || !newName.trim()}
            >
              <Plus />
            </Button>
          </form>
        ) : null}
      </section>

      {!drawn ? (
        <section aria-labelledby="santa-rules" className="mt-5 rounded-2xl bg-cream p-5">
          <h2 id="santa-rules" className="text-lg font-semibold">
            Regras do sorteio
          </h2>
          <div className="mt-3 flex flex-col gap-3">
            <Checkbox
              checked={group.allowSelfJoin}
              disabled={busy}
              onChange={(event) =>
                void apply(
                  () => updateSantaGroup(group.id, { allow_self_join: event.target.checked }),
                  {
                    fallback: "Não foi possível salvar.",
                  },
                )
              }
            >
              Deixar entrar pelo link quem não está na lista
            </Checkbox>
            <Checkbox
              checked={group.avoidReciprocal}
              disabled={busy}
              onChange={(event) =>
                void apply(
                  () => updateSantaGroup(group.id, { avoid_reciprocal: event.target.checked }),
                  {
                    fallback: "Não foi possível salvar.",
                  },
                )
              }
            >
              Evitar troca direta (A tira B e B tira A)
            </Checkbox>
          </div>
          {total >= 2 ? (
            <details className="mt-4" open={group.exclusions.length > 0}>
              <summary className="cursor-pointer py-2 font-semibold">
                Restrições{group.exclusions.length > 0 ? ` (${group.exclusions.length})` : ""}
              </summary>
              <div className="mt-3">
                <ExclusionsEditor
                  people={group.participants}
                  disabled={busy}
                  pairs={group.exclusions.map((rule): ExclusionPair => [
                    rule.giverId,
                    rule.receiverId,
                  ])}
                  onChange={(pairs) =>
                    void apply(() => replaceSantaExclusions(group.id, pairs), {
                      fallback: "Não foi possível salvar as restrições.",
                    })
                  }
                />
              </div>
            </details>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="santa-draw" className="mt-5 rounded-2xl bg-cream p-5">
        <h2 id="santa-draw" className="text-lg font-semibold">
          {drawn ? "Sorteio feito" : "Sorteio"}
        </h2>
        <p className="mt-1 text-sm text-muted">Ninguém vê o resultado dos outros, nem você.</p>
        {drawn ? (
          <>
            {group.relaxed ? (
              <p className="mt-2 text-sm">
                Com as restrições do grupo não deu para evitar troca direta.
              </p>
            ) : null}
            <p className="mt-3 text-sm font-semibold">
              {missing.length === 0
                ? "Todo mundo já viu quem tirou."
                : `${missing.length === 1 ? "1 pessoa ainda não viu" : `${missing.length} pessoas ainda não viram`} quem tirou.`}
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {missing.length > 0 ? (
                <Button
                  type="button"
                  onClick={async () => {
                    const text = remindMessage(group.name, link, missing);
                    setFeedback(
                      (await copy(text))
                        ? { kind: "success", text: "Mensagem copiada. Cole no grupo da turma." }
                        : { kind: "info", text },
                    );
                  }}
                >
                  <Copy />
                  Lembrar quem não viu
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmation({ kind: "redraw" })}
              >
                <Shuffle />
                Sortear de novo
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => setConfirmation({ kind: "reopen" })}
              >
                Reabrir para editar
              </Button>
            </div>
          </>
        ) : (
          <>
            {total < 3 ? (
              <p className="mt-3 text-sm">Chame pelo menos 3 pessoas para sortear.</p>
            ) : null}
            <Button
              type="button"
              className="mt-4 w-full sm:w-auto"
              disabled={busy || total < 3}
              onClick={() => setConfirmation({ kind: "draw" })}
            >
              <Shuffle />
              Sortear
            </Button>
          </>
        )}
      </section>

      <div className="mt-8">
        <Button type="button" variant="danger" onClick={() => setConfirmation({ kind: "delete" })}>
          Excluir grupo
        </Button>
      </div>

      <ConfirmDialog
        open={confirmation !== null}
        title={confirmCopy?.title ?? ""}
        description={confirmCopy?.description ?? ""}
        confirmLabel={confirmCopy?.label ?? ""}
        busy={busy || remove.isPending}
        error={remove.error ? errorText(remove.error, "Não foi possível excluir.") : null}
        onConfirm={() => void confirm()}
        onCancel={() => setConfirmation(null)}
      />

      <RenameDialog
        person={renaming}
        busy={busy}
        onClose={() => setRenaming(null)}
        onSave={async (name) => {
          if (!renaming) return;
          if (
            await apply(() => renameSantaParticipant(group.id, renaming.id, name), {
              fallback: "Não foi possível renomear.",
            })
          ) {
            setRenaming(null);
          }
        }}
      />

      <GroupDetailsDialog
        open={editing}
        group={group}
        busy={busy}
        onClose={() => setEditing(false)}
        onSave={async (changes) => {
          if (
            await apply(() => updateSantaGroup(group.id, changes), {
              success: "Dados salvos.",
              fallback: "Não foi possível salvar.",
            })
          ) {
            setEditing(false);
          }
        }}
      />
    </div>
  );
}

function BackLink() {
  return (
    <Link
      href="/amigo-secreto"
      className="inline-flex items-center gap-1 text-sm font-semibold text-muted"
    >
      <ArrowLeft className="size-4" />
      Amigo secreto
    </Link>
  );
}

function RenameDialog({
  person,
  busy,
  onClose,
  onSave,
}: {
  person: OrganizerParticipant | null;
  busy: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  return (
    <Modal open={person !== null} title="Renomear" onClose={onClose}>
      {person ? (
        <RenameForm key={person.id} person={person} busy={busy} onClose={onClose} onSave={onSave} />
      ) : null}
    </Modal>
  );
}

function RenameForm({
  person,
  busy,
  onClose,
  onSave,
}: {
  person: OrganizerParticipant;
  busy: boolean;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const [value, setValue] = useState(person.name);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (value.trim()) onSave(value.trim());
      }}
    >
      <h2 className="font-display text-2xl font-semibold">Renomear</h2>
      <Field id="santa-rename" label="Nome" className="mt-4">
        {(control) => (
          <Input
            {...control}
            value={value}
            maxLength={MAX_NAME}
            autoFocus
            onChange={(event) => setValue(event.target.value)}
          />
        )}
      </Field>
      <div className={cn("mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end")}>
        <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={busy} disabled={!value.trim()}>
          Salvar
        </Button>
      </div>
    </form>
  );
}
