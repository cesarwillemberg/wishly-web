"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { useSessionUser } from "@/components/app-shell";
import { useLingering } from "@/components/motion/use-presence";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { DialogSkeleton } from "@/components/ui/dialog-skeleton";
import { Input } from "@/components/ui/input";
import { avatarSrc, cleanDisplayName, emailChangeError, passwordChangeError } from "@/lib/account";
import {
  ApiError,
  changeEmail,
  changePassword,
  deleteAvatar,
  updateProfile,
  uploadAvatar,
} from "@/lib/client-api";
import { PHOTO_PICK_MAX_BYTES, PHOTO_TYPES } from "@/lib/crop-image";

// The cropper (and react-easy-crop) is only needed once a photo has been picked.
const AvatarCropper = dynamic(
  () => import("@/components/settings/avatar-cropper").then((module) => module.AvatarCropper),
  { loading: () => <DialogSkeleton title="Carregando o recorte da foto" rows={1} /> },
);

type Status = { kind: "ok" | "error"; text: string } | null;

function errorText(reason: unknown, fallback: string): string {
  return reason instanceof ApiError ? reason.message : fallback;
}

function StatusLine({ status }: { status: Status }) {
  return (
    <p
      className={`mt-2 min-h-6 text-sm ${status?.kind === "error" ? "text-danger" : "text-forest"}`}
      role={status?.kind === "error" ? "alert" : "status"}
    >
      {status?.text}
    </p>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <label htmlFor={id} className="mb-1 block text-sm font-semibold text-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

export function AccountSettings() {
  const user = useSessionUser();
  const router = useRouter();

  return (
    <>
      <PhotoSection
        name={user.name}
        src={avatarSrc({ id: user.id, hasAvatar: user.hasAvatar, avatarAt: user.avatarAt })}
        hasPhoto={user.hasAvatar}
        onChanged={() => router.refresh()}
      />
      <NameSection
        current={user.displayName ?? ""}
        placeholder={user.email.split("@")[0] ?? ""}
        onChanged={() => router.refresh()}
      />
      <EmailSection current={user.email} onChanged={() => router.refresh()} />
      <PasswordSection />
      <AlertsSection initial={user.emailPriceAlerts} />
    </>
  );
}

function PhotoSection({
  name,
  src,
  hasPhoto,
  onChanged,
}: {
  name: string;
  src: string | null;
  hasPhoto: boolean;
  onChanged: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  // The cropper stays a moment after closing, to animate out.
  const cropper = useLingering(file);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  function pick(chosen: File | undefined) {
    setStatus(null);
    if (!chosen) return;
    if (!PHOTO_TYPES.includes(chosen.type)) {
      setStatus({ kind: "error", text: "Envie uma imagem JPEG, PNG ou WebP." });
      return;
    }
    if (chosen.size > PHOTO_PICK_MAX_BYTES) {
      setStatus({ kind: "error", text: "Essa imagem é grande demais. Escolha uma menor." });
      return;
    }
    setFile(chosen);
  }

  async function save(photo: Blob) {
    try {
      await uploadAvatar(photo);
    } catch (reason) {
      throw new Error(errorText(reason, "Não foi possível salvar a foto."));
    }
    setFile(null);
    setStatus({ kind: "ok", text: "Foto atualizada." });
    onChanged();
  }

  async function remove() {
    setBusy(true);
    setStatus(null);
    try {
      await deleteAvatar();
      setStatus({ kind: "ok", text: "Foto removida." });
      onChanged();
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível remover a foto.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Foto">
      <div className="mt-3 flex items-center gap-4">
        <Avatar name={name} size={80} src={src} />
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {hasPhoto ? "Trocar foto" : "Adicionar foto"}
          </Button>
          {hasPhoto ? (
            <Button variant="danger" size="sm" disabled={busy} onClick={() => void remove()}>
              Remover
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept={PHOTO_TYPES.join(",")}
          className="hidden"
          aria-label="Escolher foto"
          onChange={(event) => {
            pick(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      <StatusLine status={status} />
      {cropper.value ? (
        <AvatarCropper
          file={cropper.value}
          open={cropper.open}
          onCancel={() => setFile(null)}
          onSave={save}
          onExited={cropper.onExited}
        />
      ) : null}
    </Section>
  );
}

function NameSection({
  current,
  placeholder,
  onChanged,
}: {
  current: string;
  placeholder: string;
  onChanged: () => void;
}) {
  const [name, setName] = useState(current);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const cleaned = cleanDisplayName(name);
    if (!cleaned.ok) {
      setStatus({ kind: "error", text: cleaned.message });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await updateProfile({ display_name: cleaned.value });
      setName(cleaned.value ?? "");
      setStatus({ kind: "ok", text: cleaned.value ? "Nome atualizado." : "Nome removido." });
      onChanged();
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar o nome.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Nome">
      <form onSubmit={(event) => void submit(event)} noValidate>
        <Field label="Como você aparece para as outras pessoas" id="settings-name">
          <Input
            id="settings-name"
            value={name}
            maxLength={120}
            placeholder={placeholder}
            autoComplete="name"
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <StatusLine status={status} />
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Salvando…" : "Salvar nome"}
        </Button>
      </form>
    </Section>
  );
}

function EmailSection({ current, onChanged }: { current: string; onChanged: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = emailChangeError(current, email, password);
    if (invalid) {
      setStatus({ kind: "error", text: invalid });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await changeEmail(email, password);
      setEmail("");
      setPassword("");
      setStatus({ kind: "ok", text: "E-mail atualizado." });
      onChanged();
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível trocar o e-mail.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="E-mail">
      <p className="mt-3 text-muted">{current}</p>
      <form onSubmit={(event) => void submit(event)} noValidate>
        <Field label="Novo e-mail" id="settings-email">
          <Input
            id="settings-email"
            type="email"
            value={email}
            autoComplete="email"
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        <Field label="Senha atual" id="settings-email-password">
          <Input
            id="settings-email-password"
            type="password"
            value={password}
            autoComplete="current-password"
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        <StatusLine status={status} />
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Salvando…" : "Trocar e-mail"}
        </Button>
      </form>
    </Section>
  );
}

function PasswordSection() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = passwordChangeError(current, next);
    if (invalid) {
      setStatus({ kind: "error", text: invalid });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setStatus({
        kind: "ok",
        text: "Senha atualizada. Os outros aparelhos precisarão entrar de novo.",
      });
    } catch (reason) {
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível trocar a senha.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Senha">
      <form onSubmit={(event) => void submit(event)} noValidate>
        <Field label="Senha atual" id="settings-password-current">
          <Input
            id="settings-password-current"
            type="password"
            value={current}
            autoComplete="current-password"
            onChange={(event) => setCurrent(event.target.value)}
          />
        </Field>
        <Field label="Nova senha (mínimo de 8 caracteres)" id="settings-password-next">
          <Input
            id="settings-password-next"
            type="password"
            value={next}
            autoComplete="new-password"
            onChange={(event) => setNext(event.target.value)}
          />
        </Field>
        <StatusLine status={status} />
        <Button type="submit" size="sm" disabled={busy}>
          {busy ? "Salvando…" : "Trocar senha"}
        </Button>
      </form>
    </Section>
  );
}

function AlertsSection({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function toggle() {
    const next = !enabled;
    setEnabled(next);
    setBusy(true);
    setStatus(null);
    try {
      await updateProfile({ email_price_alerts: next });
      setStatus({
        kind: "ok",
        text: next ? "Você vai receber e-mails de queda de preço." : "E-mails de preço desligados.",
      });
      router.refresh();
    } catch (reason) {
      setEnabled(!next);
      setStatus({ kind: "error", text: errorText(reason, "Não foi possível salvar essa opção.") });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Section title="Alertas de preço">
      <div className="mt-3 flex items-center justify-between gap-4">
        <span id="alerts-label" className="leading-[1.4]">
          Receber um e-mail quando o preço de um item cair
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby="alerts-label"
          disabled={busy}
          onClick={() => void toggle()}
          className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors focus-visible:ring-[1.4px] focus-visible:ring-accent focus-visible:outline-none disabled:opacity-55 ${enabled ? "bg-accent" : "bg-control"}`}
        >
          <span
            className={`absolute top-0.5 left-0.5 size-6 rounded-full bg-white shadow transition-transform ${enabled ? "translate-x-5" : ""}`}
          />
        </button>
      </div>
      <p className="mt-2 text-sm text-muted">Os avisos dentro do site continuam ligados.</p>
      <StatusLine status={status} />
    </Section>
  );
}
