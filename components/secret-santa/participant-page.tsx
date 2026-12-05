"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Gift, LockKeyhole } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { PlainDialog } from "@/components/ui/plain-dialog";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { PublicApiError } from "@/lib/public-client-api";
import { Checkbox } from "@/components/ui/checkbox";
import { EVENTS_KEY } from "@/lib/events";
import {
  claimName,
  fetchAccountMe,
  fetchMe,
  fetchPublicGroup,
  joinGroup,
  linkAccount,
  markViewed,
  unlinkAccount,
  type SantaAccess,
} from "@/lib/santa-public-client";
import {
  MAX_NAME,
  budgetLabel,
  deleteNotice,
  formatEventDate,
  personalLink,
  type BudgetRange,
  type PublicGroup,
  type PublicParticipant,
  type SantaMe,
} from "@/lib/secret-santa";
import { readToken, removeToken, takeTokenFromHash, writeToken } from "@/lib/secret-santa-token";
import { ParticipantEmail } from "@/components/secret-santa/participant-email";
import { MyWishes, ReceiverWishes } from "@/components/secret-santa/wishlist";
import { cn } from "@/lib/utils";

const noSubscription = () => () => {};
const POLL_MS = 15_000;
// Query key for the part opened through the account (tokens never look like this).
const ACCOUNT_KEY = "account";

export function santaMeKey(slug: string, token: string) {
  return ["santa-me", slug, token] as const;
}

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof PublicApiError ? reason.message : fallback;
}

/** Brand header and page frame shared with the loading fallback. */
export function ParticipantShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="bg-brand pt-[env(safe-area-inset-top)] ps-[max(1.25rem,env(safe-area-inset-left))] pe-[max(1.25rem,env(safe-area-inset-right))]">
        <div className="mx-auto flex h-14 w-full max-w-[560px] items-center">
          <span className="font-display text-[28px] leading-none font-semibold text-brand-cream italic">
            Wishly
          </span>
        </div>
      </header>
      <main className="flex-1 px-5 py-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto w-full max-w-[560px]">{children}</div>
      </main>
    </div>
  );
}

/**
 * The page a participant opens from the group link. Without a token it asks "Quem é você?"; with one
 * it shows the draw. The token comes from this browser's storage or from a personal link's fragment
 * (`#p=`), which is stored and then removed from the address bar.
 */
export function ParticipantPage({ slug, signedIn }: { slug: string; signedIn: boolean }) {
  const queryClient = useQueryClient();
  const [access, setAccess] = useState<SantaAccess | null | undefined>(undefined);
  const [justClaimed, setJustClaimed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const start = useRef((value: SantaAccess | null) => setAccess(value));
  useEffect(() => {
    let live = true;
    const fromLink = takeTokenFromHash(window.location.hash);
    if (fromLink) {
      writeToken(window.localStorage, slug, fromLink);
      // The token must not stay in the address bar, history or a screenshot.
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    // A personal link or a token saved in this browser always wins over the account.
    const token = fromLink ?? readToken(window.localStorage, slug);
    if (token) {
      start.current({ kind: "token", token });
    } else if (!signedIn) {
      start.current(null);
    } else {
      // Signed in to Wishly: the organizer taking part comes in through the account, without a link.
      fetchAccountMe(slug).then(
        (found) => {
          if (!live) return;
          if (found) queryClient.setQueryData(santaMeKey(slug, ACCOUNT_KEY), found);
          start.current(found ? { kind: "account" } : null);
        },
        () => live && start.current(null),
      );
    }
    return () => {
      live = false;
    };
  }, [slug, signedIn, queryClient]);

  function forget(message: string | null) {
    if (access?.kind === "token") removeToken(window.localStorage, slug);
    setAccess(null);
    setJustClaimed(false);
    setNotice(message);
    if (access?.kind === "account") void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
  }

  /** Token kept in this browser, or none when the name is on the account ("Meus eventos" changes). */
  function switchAccess(next: SantaAccess) {
    if (next.kind === "token") writeToken(window.localStorage, slug, next.token);
    else removeToken(window.localStorage, slug);
    setAccess(next);
    void queryClient.invalidateQueries({ queryKey: EVENTS_KEY });
  }

  return (
    <ParticipantShell>
      {access === undefined ? (
        <PageSkeleton />
      ) : access === null ? (
        <ChooseName
          slug={slug}
          signedIn={signedIn}
          notice={notice}
          onChosen={(value) => {
            setNotice(null);
            setJustClaimed(true);
            switchAccess(value === null ? { kind: "account" } : { kind: "token", token: value });
          }}
        />
      ) : (
        <MyDraw
          slug={slug}
          access={access}
          signedIn={signedIn}
          justClaimed={justClaimed}
          onAccessChange={(next) => {
            setJustClaimed(false);
            switchAccess(next);
          }}
          onReleased={() =>
            forget(access.kind === "token" ? "Seu nome foi liberado. Escolha de novo." : null)
          }
        />
      )}
    </ParticipantShell>
  );
}

function PageSkeleton() {
  return (
    <LoadingRegion label="Abrindo o amigo secreto">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
    </LoadingRegion>
  );
}

function GroupHeading({ group }: { group: PublicGroup }) {
  const budget = budgetLabel(group.budgetMinCents, group.budgetMaxCents);
  return (
    <div>
      <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">Amigo secreto</p>
      <h1 className="mt-1 font-display text-[30px] leading-[1.1] font-semibold break-words">
        {group.name}
      </h1>
      <p className="mt-1 text-[15px] text-muted">
        {group.eventAt ? formatEventDate(group.eventAt) : "Data a combinar"}
        {" · "}
        {budget ? `Presente ${budget}` : "Valor a combinar"}
      </p>
    </div>
  );
}

function Footer({ group }: { group: PublicGroup }) {
  return (
    <footer className="mt-10 border-t border-line pt-5 text-sm text-muted">
      <p>{deleteNotice(group.deleteAfter, Boolean(group.eventAt))}</p>
      <p className="mt-3">
        <Link
          href={`/cadastro?next=${encodeURIComponent("/amigo-secreto/novo")}`}
          className="inline-flex min-h-12 items-center font-semibold text-accent underline-offset-4 hover:underline"
        >
          Crie o seu amigo secreto
        </Link>
        {" · "}
        <Link href="/privacidade" className="underline-offset-4 hover:underline">
          Privacidade
        </Link>
      </p>
    </footer>
  );
}

// --- Choosing a name ---

function ChooseName({
  slug,
  signedIn,
  notice,
  onChosen,
}: {
  slug: string;
  signedIn: boolean;
  notice: string | null;
  /** The personal token, or null when the name went to the account. */
  onChosen: (token: string | null) => void;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["santa-public", slug],
    queryFn: () => fetchPublicGroup(slug),
    refetchInterval: POLL_MS,
  });
  const [chosen, setChosen] = useState<PublicParticipant | null>(null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ticked by default when signed in. Someone choosing for another person (a child) unticks it.
  const [keepOnAccount, setKeepOnAccount] = useState(true);
  const onAccount = signedIn && keepOnAccount;

  const claim = useMutation({
    mutationFn: (person: PublicParticipant) => claimName(slug, person.id, onAccount),
    onSuccess: (result) => {
      setChosen(null);
      onChosen(result.token);
    },
    onError: (reason) => {
      setChosen(null);
      setError(errorText(reason, "Não foi possível escolher o nome."));
      void queryClient.invalidateQueries({ queryKey: ["santa-public", slug] });
    },
  });

  if (query.isPending) return <PageSkeleton />;
  if (query.isError) {
    const gone = query.error instanceof PublicApiError && query.error.status === 404;
    return (
      <div>
        <h1 className="font-display text-[30px] leading-[1.1] font-semibold">
          {gone ? "Esse link não está mais disponível" : "Não foi possível abrir"}
        </h1>
        <LoadError
          className="mt-4"
          message={
            gone
              ? "Peça um link novo para quem organizou."
              : errorText(query.error, "Tente de novo em instantes.")
          }
          onRetry={gone ? undefined : () => void query.refetch()}
        />
      </div>
    );
  }

  const group = query.data;
  const free = group.participants.filter((person) => !person.claimed);
  const taken = group.participants.filter((person) => person.claimed);
  return (
    <div>
      <GroupHeading group={group} />
      {notice ? (
        <FormAlert kind="info" className="mt-4">
          {notice}
        </FormAlert>
      ) : null}
      {error ? <FormAlert className="mt-4">{error}</FormAlert> : null}
      <h2 className="mt-6 text-xl font-semibold">Quem é você?</h2>
      {free.length === 0 ? (
        <p className="mt-2 text-muted">Todos os nomes já foram escolhidos.</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" aria-label="Nomes do grupo">
          {free.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setChosen(person);
                }}
                className="flex h-14 w-full items-center rounded-xl border border-control bg-surface px-4 text-left text-lg font-semibold transition-colors hover:bg-cream focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
              >
                {person.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {signedIn && (free.length > 0 || group.allowSelfJoin) ? (
        <Checkbox
          id="santa-keep-on-account"
          className="mt-4"
          checked={keepOnAccount}
          onChange={(event) => setKeepOnAccount(event.target.checked)}
        >
          Guardar na minha conta Wishly
          <span className="block text-sm text-muted">
            Você abre este amigo secreto entrando na sua conta, em qualquer aparelho. Desmarque se
            estiver escolhendo por outra pessoa.
          </span>
        </Checkbox>
      ) : null}
      {taken.length > 0 ? (
        <p className="mt-4 text-sm text-muted">
          Já entraram: {taken.map((person) => person.name).join(", ")}
        </p>
      ) : null}
      {group.allowSelfJoin ? (
        <Button type="button" variant="ghost" className="mt-4" onClick={() => setJoining(true)}>
          Não achei meu nome
        </Button>
      ) : null}
      <Footer group={group} />

      <PlainDialog
        open={chosen !== null}
        title="Confirmar nome"
        onClose={() => !claim.isPending && setChosen(null)}
      >
        {chosen ? (
          <div>
            <h2 className="font-display text-2xl font-semibold">Você é {chosen.name}?</h2>
            <p className="mt-2 text-muted">
              {onAccount
                ? "Isso guarda seu nome na sua conta Wishly."
                : "Isso guarda seu nome neste aparelho."}
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={claim.isPending}
                onClick={() => setChosen(null)}
              >
                Não sou eu
              </Button>
              <Button type="button" loading={claim.isPending} onClick={() => claim.mutate(chosen)}>
                Sou eu
              </Button>
            </div>
          </div>
        ) : null}
      </PlainDialog>

      <JoinDialog
        open={joining}
        slug={slug}
        onAccount={onAccount}
        onClose={() => setJoining(false)}
        onJoined={(value) => {
          setJoining(false);
          onChosen(value);
        }}
      />
    </div>
  );
}

function JoinDialog({
  open,
  slug,
  onAccount,
  onClose,
  onJoined,
}: {
  open: boolean;
  slug: string;
  onAccount: boolean;
  onClose: () => void;
  onJoined: (token: string | null) => void;
}) {
  const [name, setName] = useState("");
  const join = useMutation({
    mutationFn: () => joinGroup(slug, name.trim(), onAccount),
    onSuccess: (result) => onJoined(result.token),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim()) join.mutate();
  }

  return (
    <PlainDialog open={open} title="Entrar no grupo" onClose={() => !join.isPending && onClose()}>
      <form onSubmit={submit}>
        <h2 className="font-display text-2xl font-semibold">Entrar no grupo</h2>
        <Field
          id="santa-join-name"
          label="Seu nome"
          className="mt-4"
          error={join.error ? errorText(join.error, "Não foi possível entrar.") : null}
        >
          {(control) => (
            <Input
              {...control}
              value={name}
              maxLength={MAX_NAME}
              autoComplete="given-name"
              onChange={(event) => setName(event.target.value)}
            />
          )}
        </Field>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" disabled={join.isPending} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={join.isPending} disabled={!name.trim()}>
            Entrar
          </Button>
        </div>
      </form>
    </PlainDialog>
  );
}

// --- With a name ---

function MyDraw({
  slug,
  access,
  signedIn,
  justClaimed,
  onAccessChange,
  onReleased,
}: {
  slug: string;
  access: SantaAccess;
  signedIn: boolean;
  justClaimed: boolean;
  onAccessChange: (next: SantaAccess) => void;
  onReleased: () => void;
}) {
  const queryClient = useQueryClient();
  const key = santaMeKey(slug, access.kind === "token" ? access.token : ACCOUNT_KEY);
  const query = useQuery({
    queryKey: key,
    queryFn: () => fetchMe(slug, access),
    // Before the draw, check now and then (only while the tab is visible) so the result shows up by itself.
    refetchInterval: (current) => (current.state.data?.group.status === "drawn" ? false : POLL_MS),
    retry: (count, reason) =>
      !(reason instanceof PublicApiError && reason.status < 500) && count < 1,
  });
  // 403: the name was released or untied. Through the account, a lost session means the same.
  const released =
    query.error instanceof PublicApiError &&
    (query.error.status === 403 || (access.kind === "account" && query.error.status === 401));
  useEffect(() => {
    if (released) onReleased();
  }, [released, onReleased]);

  if (query.isPending || released) return <PageSkeleton />;
  if (query.isError) {
    const gone = query.error instanceof PublicApiError && query.error.status === 404;
    return (
      <div>
        <h1 className="font-display text-[30px] leading-[1.1] font-semibold">
          {gone ? "Esse link não está mais disponível" : "Não foi possível abrir"}
        </h1>
        <LoadError
          className="mt-4"
          message={
            gone
              ? "O grupo foi excluído ou já passou do prazo."
              : errorText(query.error, "Tente de novo em instantes.")
          }
          onRetry={gone ? undefined : () => void query.refetch()}
        />
      </div>
    );
  }

  const me = query.data;
  const update = (next: SantaMe) => queryClient.setQueryData(key, next);
  return (
    <div>
      <GroupHeading group={me.group} />
      <p className="mt-3 text-[15px]">
        Você está como <strong>{me.me.name}</strong>.
      </p>
      {me.seenPreviousVersion ? (
        <FormAlert kind="info" className="mt-4">
          O sorteio foi refeito. Veja quem você tirou agora.
        </FormAlert>
      ) : null}

      <div className="mt-5">
        {me.group.status === "drawn" && me.receiver ? (
          <RevealCard
            key={me.group.drawVersion}
            receiver={me.receiver}
            range={{ min: me.group.budgetMinCents, max: me.group.budgetMaxCents }}
            onReveal={() => {
              if (me.viewed) return;
              markViewed(slug, access).then(update, () => undefined);
            }}
          />
        ) : (
          <section aria-labelledby="santa-wait" className="rounded-2xl bg-cream p-5">
            <Gift aria-hidden className="size-8 text-accent" />
            <h2 id="santa-wait" className="mt-2 text-xl font-semibold">
              O sorteio ainda não saiu
            </h2>
            <p className="mt-1 text-muted">
              Assim que sair, quem você tirou aparece aqui. Enquanto isso, monte sua lista de
              desejos.
            </p>
          </section>
        )}
      </div>

      <MyWishes slug={slug} access={access} me={me} signedIn={signedIn} onChange={update} />
      {access.kind === "token" ? (
        <>
          <PersonalLink slug={slug} token={access.token} highlight={justClaimed} />
          {signedIn ? (
            <SaveOnAccount
              slug={slug}
              token={access.token}
              onSaved={(next) => {
                queryClient.setQueryData(santaMeKey(slug, ACCOUNT_KEY), next);
                onAccessChange({ kind: "account" });
              }}
            />
          ) : null}
          <ParticipantEmail slug={slug} access={access} me={me} onChange={update} />
        </>
      ) : (
        <section className="mt-5 rounded-2xl bg-cream/60 p-5 text-sm text-muted">
          <p>
            Você entra pela sua conta do Wishly. Não precisa de link: é só abrir este grupo logado,
            em qualquer aparelho.
          </p>
          {me.organizer ? null : (
            <RemoveFromAccount
              slug={slug}
              onRemoved={(token) => onAccessChange({ kind: "token", token })}
            />
          )}
        </section>
      )}
      <Footer group={me.group} />
    </div>
  );
}

/** Signed in with a name picked in this browser: move it to the account ("Meus eventos"). */
function SaveOnAccount({
  slug,
  token,
  onSaved,
}: {
  slug: string;
  token: string;
  onSaved: (next: SantaMe) => void;
}) {
  const [open, setOpen] = useState(false);
  const save = useMutation({
    mutationFn: () => linkAccount(slug, token),
    onSuccess: (next) => {
      setOpen(false);
      onSaved(next);
    },
  });
  return (
    <section aria-labelledby="santa-save-account" className="mt-5 rounded-2xl bg-cream/60 p-5">
      <h2 id="santa-save-account" className="font-semibold">
        Guardar na sua conta
      </h2>
      <p className="mt-1 text-sm text-muted">
        Assim este amigo secreto aparece em “Meus eventos” e abre em qualquer aparelho em que você
        entrar.
      </p>
      <Button
        type="button"
        variant="outline"
        className="mt-3"
        onClick={() => {
          save.reset();
          setOpen(true);
        }}
      >
        Salvar na minha conta
      </Button>
      <PlainDialog
        open={open}
        title="Salvar na minha conta"
        onClose={() => !save.isPending && setOpen(false)}
      >
        <h2 className="font-display text-2xl font-semibold">Salvar na sua conta?</h2>
        <p className="mt-2 text-muted">
          Depois disso, abra este amigo secreto entrando na sua conta Wishly em qualquer aparelho. O
          link pessoal deste navegador deixa de valer.
        </p>
        {save.error ? (
          <FormAlert className="mt-4">
            {errorText(save.error, "Não foi possível salvar agora.")}
          </FormAlert>
        ) : null}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={save.isPending}
            onClick={() => setOpen(false)}
          >
            Cancelar
          </Button>
          <Button type="button" loading={save.isPending} onClick={() => save.mutate()}>
            Salvar
          </Button>
        </div>
      </PlainDialog>
    </section>
  );
}

/** A participant (not the organizer) tied to the account takes the group off it, keeping their part. */
function RemoveFromAccount({
  slug,
  onRemoved,
}: {
  slug: string;
  onRemoved: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => unlinkAccount(slug),
    onSuccess: (token) => {
      setOpen(false);
      onRemoved(token);
    },
  });
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        className="mt-3"
        onClick={() => {
          remove.reset();
          setOpen(true);
        }}
      >
        Remover da minha conta
      </Button>
      <PlainDialog
        open={open}
        title="Remover da minha conta"
        onClose={() => !remove.isPending && setOpen(false)}
      >
        <h2 className="font-display text-2xl font-semibold">Remover da sua conta?</h2>
        <p className="mt-2 text-muted">
          Este amigo secreto sai da sua conta e fica guardado só neste navegador. Se você limpar o
          navegador ou trocar de aparelho, vai precisar pedir ao organizador para liberar seu nome.
          A lista Wishly ligada também sai.
        </p>
        {remove.error ? (
          <FormAlert className="mt-4">
            {errorText(remove.error, "Não foi possível remover agora.")}
          </FormAlert>
        ) : null}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={remove.isPending}
            onClick={() => setOpen(false)}
          >
            Cancelar
          </Button>
          <Button type="button" loading={remove.isPending} onClick={() => remove.mutate()}>
            Remover
          </Button>
        </div>
      </PlainDialog>
    </>
  );
}

/** "Você tirou": hidden until tapped, so nobody nearby sees it. */
function RevealCard({
  receiver,
  range,
  onReveal,
}: {
  receiver: NonNullable<SantaMe["receiver"]>;
  range: BudgetRange;
  onReveal: () => void;
}) {
  const { name } = receiver;
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="santa-result" className="overflow-hidden rounded-2xl bg-cream p-5">
      <h2 id="santa-result" className="text-xl font-semibold">
        Você tirou
      </h2>
      {open ? (
        <div className="santa-reveal">
          <p
            className="mt-2 font-display text-[40px] leading-[1.05] font-semibold break-words text-accent"
            data-testid="santa-receiver"
          >
            {name}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <LockKeyhole aria-hidden className="size-4" />
            Só você vê quem tirou.
          </p>
          <ReceiverWishes name={name} wishes={receiver.wishes} list={receiver.list} range={range} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            onReveal();
          }}
          className="mt-3 flex h-24 w-full items-center justify-center rounded-xl border-2 border-dashed border-accent/50 bg-surface text-lg font-semibold text-accent transition-colors hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none"
        >
          Toque para revelar
        </button>
      )}
    </section>
  );
}

function PersonalLink({
  slug,
  token,
  highlight,
}: {
  slug: string;
  token: string;
  highlight: boolean;
}) {
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const link = origin ? personalLink(origin, slug, token) : "";
  return (
    <section
      aria-labelledby="santa-link"
      className={cn(
        "mt-5 rounded-2xl p-5",
        highlight ? "border border-accent/40 bg-cream" : "bg-cream/60",
      )}
    >
      <h2 id="santa-link" className="font-semibold">
        {highlight ? "Guarde este link" : "Seu link pessoal"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        Com ele você volta ao grupo em outro aparelho. Não mande para ninguém: quem abrir entra como
        você.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(link);
              setState("copied");
            } catch {
              setState("failed");
            }
          }}
        >
          <Copy />
          Copiar meu link
        </Button>
      </div>
      {state === "copied" ? (
        <p role="status" className="mt-2 text-sm text-forest">
          Link copiado.
        </p>
      ) : state === "failed" ? (
        <p className="mt-2 text-sm break-all">{link}</p>
      ) : null}
    </section>
  );
}
