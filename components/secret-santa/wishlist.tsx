"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { FormAlert } from "@/components/ui/form-alert";
import { Input } from "@/components/ui/input";
import { LoadError } from "@/components/ui/load-error";
import { PlainDialog } from "@/components/ui/plain-dialog";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { trackClick } from "@/lib/clicks";
import { productHref } from "@/lib/domain";
import { formatMoney } from "@/lib/money";
import { PublicApiError } from "@/lib/public-client-api";
import {
  addWish,
  deleteWish,
  fetchOwnLists,
  linkList,
  unlinkList,
  updateWish,
  type WishInput,
  type SantaAccess,
} from "@/lib/santa-public-client";
import {
  MAX_WISHES,
  MAX_WISH_TITLE,
  OUTSIDE_BUDGET,
  budgetStatus,
  budgetWarning,
  centsToInput,
  collapse,
  formatCents,
  linkedImageSrc,
  linkedItemCents,
  parseBudgetInput,
  wishUrlOk,
  type BudgetRange,
  type LinkedList,
  type SantaMe,
  type SantaWish,
} from "@/lib/secret-santa";

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof PublicApiError ? reason.message : fallback;
}

const PREVIEW = 3;

/** The mark on an item whose price is outside the range the group agreed on. */
function OutsideBudget({ cents, range }: { cents: number | null; range: BudgetRange }) {
  if (budgetStatus(cents, range) !== "outside") return null;
  return (
    <span className="mt-1 inline-flex rounded-full bg-danger/10 px-2 py-0.5 text-xs font-semibold text-danger">
      {OUTSIDE_BUDGET}
    </span>
  );
}

// --- What the person who was drawn wants ---

/** The drawn person's wishes and linked list, the first few at once and the rest on request. */
export function ReceiverWishes({
  name,
  wishes,
  list,
  range,
}: {
  name: string;
  wishes: SantaWish[];
  list: LinkedList | null;
  range: BudgetRange;
}) {
  const [all, setAll] = useState(false);
  const rows: Row[] = [
    ...wishes.map((wish): Row => ({
      id: wish.id,
      title: wish.title,
      href: wish.buyUrl ?? productHref(wish.url),
      item: false,
      price: wish.priceCents === null ? null : `cerca de ${formatCents(wish.priceCents)}`,
      cents: wish.priceCents,
      image: null,
    })),
    ...(list?.items ?? []).map((item): Row => ({
      id: item.id,
      title: item.name,
      href: item.buyUrl ?? productHref(item.url),
      item: true,
      price: item.price === null ? null : formatMoney(item.price, item.currency),
      cents: linkedItemCents(item.price, item.currency),
      image: linkedImageSrc(item.image),
    })),
  ];
  if (rows.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted">
        {name} ainda não fez a lista de desejos. Volte aqui mais perto da troca.
      </p>
    );
  }
  const shown = all ? rows : rows.slice(0, PREVIEW);
  return (
    <div className="mt-5">
      <h3 className="font-semibold">Lista de desejos de {name}</h3>
      {list ? <p className="text-sm text-muted">Inclui a lista “{list.name}” do Wishly.</p> : null}
      <ul className="mt-2 flex flex-col gap-2" aria-label={`Desejos de ${name}`}>
        {shown.map((row) => (
          <li key={row.id} className="flex items-center gap-3 rounded-xl bg-surface p-3">
            {row.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- a small signed photo from our own proxy
              <img
                src={row.image}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                decoding="async"
                className="size-12 shrink-0 rounded-lg bg-paper object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              {row.href ? (
                <a
                  href={row.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={row.item ? () => trackClick(row.id, "santa") : undefined}
                  className="font-semibold break-words underline-offset-4 hover:underline"
                >
                  {row.title}
                </a>
              ) : (
                <span className="font-semibold break-words">{row.title}</span>
              )}
              {row.price ? <p className="text-sm text-muted">{row.price}</p> : null}
              <OutsideBudget cents={row.cents} range={range} />
            </div>
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="mt-2"
          onClick={() => setAll(!all)}
        >
          {all ? "Ver menos" : `Ver mais (${rows.length - PREVIEW})`}
        </Button>
      ) : null}
    </div>
  );
}

type Row = {
  id: string;
  title: string;
  href: string | null;
  /** A Wishly item (from a linked list), whose clicks are counted; wishes are not items. */
  item: boolean;
  price: string | null;
  cents: number | null;
  image: string | null;
};

// --- The participant's own list ---

export function MyWishes({
  slug,
  access,
  me,
  signedIn,
  onChange,
}: {
  slug: string;
  access: SantaAccess;
  me: SantaMe;
  signedIn: boolean;
  onChange: (next: SantaMe) => void;
}) {
  const [editing, setEditing] = useState<SantaWish | "new" | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wishes = me.me.wishes;
  const range: BudgetRange = { min: me.group.budgetMinCents, max: me.group.budgetMaxCents };
  const setWishes = (next: SantaWish[]) => onChange({ ...me, me: { ...me.me, wishes: next } });

  const remove = useMutation({
    mutationFn: (wish: SantaWish) => deleteWish(slug, access, wish.id),
    onSuccess: setWishes,
    onError: (reason) => setError(errorText(reason, "Não foi possível tirar o item.")),
  });
  const unlink = useMutation({
    mutationFn: () => unlinkList(slug, access),
    onSuccess: onChange,
    onError: (reason) => setError(errorText(reason, "Não foi possível desligar a lista.")),
  });

  return (
    <section aria-labelledby="santa-mine" className="mt-5 rounded-2xl bg-cream p-5">
      <h2 id="santa-mine" className="text-lg font-semibold">
        Minha lista de desejos
      </h2>
      <p className="mt-1 text-sm text-muted">Ajude quem tirou você a acertar no presente.</p>
      {error ? <FormAlert className="mt-3">{error}</FormAlert> : null}

      {wishes.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-2" aria-label="Meus desejos">
          {wishes.map((wish) => (
            <li key={wish.id} className="flex items-center gap-2 rounded-xl bg-surface ps-3">
              <div className="min-w-0 flex-1 py-2">
                <p className="font-semibold break-words">{wish.title}</p>
                {wish.priceCents !== null ? (
                  <p className="text-sm text-muted">cerca de {formatCents(wish.priceCents)}</p>
                ) : null}
                <OutsideBudget cents={wish.priceCents} range={range} />
              </div>
              <button
                type="button"
                aria-label={`Editar ${wish.title}`}
                onClick={() => setEditing(wish)}
                className="flex size-12 shrink-0 items-center justify-center rounded-xl text-muted hover:text-ink"
              >
                <Pencil className="size-5" />
              </button>
              <button
                type="button"
                aria-label={`Tirar ${wish.title}`}
                disabled={remove.isPending}
                onClick={() => {
                  setError(null);
                  remove.mutate(wish);
                }}
                className="flex size-12 shrink-0 items-center justify-center rounded-xl text-muted hover:text-danger"
              >
                <Trash2 className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <Button
        type="button"
        variant="outline"
        className="mt-3 w-full sm:w-auto"
        disabled={wishes.length >= MAX_WISHES}
        onClick={() => {
          setError(null);
          setEditing("new");
        }}
      >
        <Plus />
        Adicionar item
      </Button>

      {me.me.list ? (
        <div className="mt-4 rounded-xl bg-surface p-3">
          <p className="text-sm">
            Usando a lista <strong>{me.me.list.name}</strong> do Wishly ({me.me.list.items.length}{" "}
            {me.me.list.items.length === 1 ? "item" : "itens"}).
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-1"
            loading={unlink.isPending}
            onClick={() => unlink.mutate()}
          >
            Desligar lista
          </Button>
        </div>
      ) : signedIn ? (
        <Button
          type="button"
          variant="ghost"
          className="mt-2 w-full sm:w-auto"
          onClick={() => setChoosing(true)}
        >
          <ListChecks />
          Usar uma lista minha
        </Button>
      ) : null}

      <WishDialog
        slug={slug}
        access={access}
        editing={editing}
        range={range}
        onClose={() => setEditing(null)}
        onSaved={(next) => {
          setWishes(next);
          setEditing(null);
        }}
      />
      <ChooseListDialog
        open={choosing}
        slug={slug}
        access={access}
        onClose={() => setChoosing(false)}
        onLinked={(next) => {
          onChange(next);
          setChoosing(false);
        }}
      />
    </section>
  );
}

function WishDialog({
  slug,
  access,
  editing,
  range,
  onClose,
  onSaved,
}: {
  slug: string;
  access: SantaAccess;
  editing: SantaWish | "new" | null;
  range: BudgetRange;
  onClose: () => void;
  onSaved: (wishes: SantaWish[]) => void;
}) {
  const title = editing === "new" ? "Adicionar item" : "Editar item";
  return (
    <PlainDialog open={editing !== null} title={title} onClose={onClose}>
      {editing ? (
        <WishForm
          key={editing === "new" ? "new" : editing.id}
          slug={slug}
          access={access}
          wish={editing === "new" ? null : editing}
          title={title}
          range={range}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </PlainDialog>
  );
}

function WishForm({
  slug,
  access,
  wish,
  title,
  range,
  onClose,
  onSaved,
}: {
  slug: string;
  access: SantaAccess;
  wish: SantaWish | null;
  title: string;
  range: BudgetRange;
  onClose: () => void;
  onSaved: (wishes: SantaWish[]) => void;
}) {
  const [text, setText] = useState(wish?.title ?? "");
  const [url, setUrl] = useState(wish?.url ?? "");
  const [price, setPrice] = useState(centsToInput(wish?.priceCents ?? null));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const typed = parseBudgetInput(price);
  const outside = typed.ok && budgetStatus(typed.cents, range) === "outside";
  const save = useMutation({
    mutationFn: (input: WishInput) =>
      wish ? updateWish(slug, access, wish.id, input) : addWish(slug, access, input),
    onSuccess: onSaved,
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const cleanTitle = collapse(text);
    const parsed = parseBudgetInput(price);
    if (!cleanTitle) found.title = "Diga o que você quer ganhar.";
    if (!wishUrlOk(url)) found.url = "Use um link que comece com http:// ou https://.";
    if (!parsed.ok) found.price = "Informe um valor como 50 ou 49,90.";
    setErrors(found);
    if (Object.keys(found).length > 0 || !parsed.ok) return;
    save.mutate({ title: cleanTitle, url: url.trim() || null, price_cents: parsed.cents });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      {save.error ? (
        <FormAlert>{errorText(save.error, "Não foi possível salvar.")}</FormAlert>
      ) : null}
      <Field id="santa-wish-title" label="O que você quer" error={errors.title}>
        {(control) => (
          <Input
            {...control}
            value={text}
            maxLength={MAX_WISH_TITLE}
            placeholder="Livro, caneca, perfume…"
            onChange={(event) => setText(event.target.value)}
          />
        )}
      </Field>
      <Field id="santa-wish-url" label="Link" optional error={errors.url}>
        {(control) => (
          <Input
            {...control}
            type="url"
            inputMode="url"
            value={url}
            placeholder="https://"
            onChange={(event) => setUrl(event.target.value)}
          />
        )}
      </Field>
      <Field
        id="santa-wish-price"
        label="Preço aproximado"
        optional
        error={errors.price}
        hint={outside ? budgetWarning(range) : null}
      >
        {(control) => (
          <Input
            {...control}
            inputMode="decimal"
            value={price}
            placeholder="R$ 50"
            onChange={(event) => setPrice(event.target.value)}
          />
        )}
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" disabled={save.isPending} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={save.isPending}>
          Salvar
        </Button>
      </div>
    </form>
  );
}

function ChooseListDialog({
  open,
  slug,
  access,
  onClose,
  onLinked,
}: {
  open: boolean;
  slug: string;
  access: SantaAccess;
  onClose: () => void;
  onLinked: (next: SantaMe) => void;
}) {
  return (
    <PlainDialog open={open} title="Usar uma lista minha" onClose={onClose}>
      {open ? (
        <ChooseList slug={slug} access={access} onClose={onClose} onLinked={onLinked} />
      ) : null}
    </PlainDialog>
  );
}

function ChooseList({
  slug,
  access,
  onClose,
  onLinked,
}: {
  slug: string;
  access: SantaAccess;
  onClose: () => void;
  onLinked: (next: SantaMe) => void;
}) {
  const lists = useQuery({ queryKey: ["santa-own-lists"], queryFn: fetchOwnLists, retry: false });
  const link = useMutation({
    mutationFn: (listId: string) => linkList(slug, access, listId),
    onSuccess: onLinked,
  });
  return (
    <div>
      <h2 className="font-display text-2xl font-semibold">Usar uma lista minha</h2>
      <p className="mt-2 text-sm text-muted">Quem tirou você vai ver os itens desta lista.</p>
      {link.error ? (
        <FormAlert className="mt-3">
          {errorText(link.error, "Não foi possível usar a lista.")}
        </FormAlert>
      ) : null}
      <div className="mt-4">
        {lists.isPending ? (
          <LoadingRegion label="Carregando suas listas" className="flex flex-col gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </LoadingRegion>
        ) : lists.isError ? (
          <LoadError
            message={
              lists.error instanceof PublicApiError && lists.error.status === 401
                ? "Entre no Wishly de novo para usar uma lista sua."
                : errorText(lists.error, "Não foi possível carregar suas listas.")
            }
          />
        ) : lists.data.length === 0 ? (
          <p className="text-sm">Você ainda não tem uma lista sua no Wishly.</p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Suas listas">
            {lists.data.map((list) => (
              <li key={list.id}>
                <button
                  type="button"
                  disabled={link.isPending}
                  onClick={() => link.mutate(list.id)}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-control bg-surface px-4 py-2 text-left font-semibold hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none disabled:opacity-55"
                >
                  <span className="min-w-0 break-words">{list.name}</span>
                  <span className="shrink-0 text-sm font-normal text-muted">
                    {list.itemCount === 1 ? "1 item" : `${list.itemCount} itens`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="mt-5 flex justify-end">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
