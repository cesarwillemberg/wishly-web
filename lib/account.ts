import { cleanEmail } from "./api/parse.ts";
import { newPasswordError } from "./password-policy.ts";

export const DISPLAY_NAME_MAX = 80;

/** Same rule as the API: collapse spaces, an empty name clears it, at most 80 characters. */
export function cleanDisplayName(
  value: string,
): { ok: true; value: string | null } | { ok: false; message: string } {
  const name = value.split(/\s+/).filter(Boolean).join(" ");
  if (name.length > DISPLAY_NAME_MAX) {
    return { ok: false, message: `O nome pode ter no máximo ${DISPLAY_NAME_MAX} caracteres.` };
  }
  return { ok: true, value: name || null };
}

export function emailChangeError(
  currentEmail: string,
  nextEmail: string,
  password: string,
): string | null {
  const email = cleanEmail(nextEmail);
  if (!email) return "Informe um e-mail válido.";
  if (email === currentEmail.trim().toLowerCase()) return "Esse já é o seu e-mail.";
  if (!password) return "Informe a senha atual.";
  return null;
}

export function passwordChangeError(currentPassword: string, nextPassword: string): string | null {
  if (!currentPassword) return "Informe a senha atual.";
  // The same check as the API, which refuses the current password before judging the new one.
  if (nextPassword === currentPassword) return "Escolha uma senha diferente da atual.";
  return newPasswordError(nextPassword);
}

/** Photo address through the authenticated BFF; `avatarAt` busts the cache when the photo changes. */
export function avatarSrc(user: {
  id: string;
  hasAvatar: boolean;
  avatarAt: string | null;
}): string | null {
  if (!user.hasAvatar) return null;
  const version = user.avatarAt ? `?v=${encodeURIComponent(user.avatarAt)}` : "";
  return `/api/bff/users/${encodeURIComponent(user.id)}/avatar${version}`;
}
