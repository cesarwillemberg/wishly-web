/**
 * Rules for a new password. The API applies the same ones (`app/account_rules.py`) and is the one that
 * decides; this runs while the person types. A login keeps accepting older, weaker passwords.
 */
export const NEW_PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

// Keep in step with COMMON_PASSWORDS in the API.
const COMMON = new Set(
  `1234567890 123456789a 12345678910 0123456789 1q2w3e4r5t 1qaz2wsx3e qwertyuiop asdfghjkl
  zxcvbnm123 qwerty1234 qwerty12345 qwe123qwe senha12345 senha123456 senhasenha senha@123
  senha1234 minhasenha minhasenha1 minhasenha123 brasil2020 brasil2021 brasil2022 brasil2023
  brasil2024 brasil2025 brasil2026 brasil1234 brasileiro flamengo10 flamengo123 corinthians
  corinthians1 palmeiras1 saopaulo10 santos1234 gremio1234 inter123456 cruzeiro10 vasco12345
  password12 password123 password1234 passw0rd123 p@ssw0rd123 p@ssword12 iloveyou12 iloveyou123
  letmein123 welcome123 welcome1234 admin12345 administrator abc1234567 abcd123456 abcdefg123
  wishly1234 wishly12345 wishlywishly mudar12345 mudar@123 trocar12345 teste12345 teste@12345`.split(
    /\s+/,
  ),
);

export type PasswordRule = {
  id: "length" | "mix" | "special" | "common";
  label: string;
  ok: boolean;
};

// Anything that is not a letter or a digit, spaces included. Keep in step with the API.
function hasSpecial(password: string): boolean {
  return /[^A-Za-zÀ-ÿ0-9]/.test(password);
}

function isCommon(password: string): boolean {
  const lowered = password.toLowerCase();
  return COMMON.has(lowered) || new Set(lowered).size < 4;
}

export function passwordRules(password: string): PasswordRule[] {
  return [
    {
      id: "length",
      label: `Pelo menos ${NEW_PASSWORD_MIN} caracteres`,
      ok: password.length >= NEW_PASSWORD_MIN,
    },
    {
      id: "mix",
      label: "Letras e números",
      ok: /[A-Za-zÀ-ÿ]/.test(password) && /\d/.test(password),
    },
    {
      id: "special",
      label: "Um caractere especial (! @ # $ ...)",
      ok: hasSpecial(password),
    },
    {
      id: "common",
      label: "Não ser uma senha comum",
      ok: password.length > 0 && !isCommon(password),
    },
  ];
}

export function newPasswordError(password: string, email = ""): string | null {
  if (password.length > PASSWORD_MAX) return "A senha é longa demais.";
  if (password.length < NEW_PASSWORD_MIN) {
    return `A senha precisa ter pelo menos ${NEW_PASSWORD_MIN} caracteres.`;
  }
  if (!/[A-Za-zÀ-ÿ]/.test(password) || !/\d/.test(password))
    return "Use letras e números na senha.";
  if (!hasSpecial(password)) return "Use pelo menos um caractere especial, como ! @ # $.";
  if (isCommon(password)) return "Essa senha é muito comum. Escolha outra.";
  const local = (email.split("@")[0] ?? "").toLowerCase();
  if (local.length >= 4 && password.toLowerCase().includes(local)) {
    return "A senha não pode conter o seu e-mail.";
  }
  return null;
}

export type Strength = 0 | 1 | 2 | 3 | 4;

export const STRENGTH_LABELS: Record<Strength, string> = {
  0: "Muito fraca",
  1: "Fraca",
  2: "Razoável",
  3: "Boa",
  4: "Forte",
};

/** A quick estimate for the first moments, before the zxcvbn dictionary has loaded. */
export function basicStrength(password: string): Strength {
  if (!password) return 0;
  const rules = passwordRules(password);
  if (!rules.every((rule) => rule.ok)) return password.length >= 6 ? 1 : 0;
  let score = 2;
  if (password.length >= 14) score += 1;
  if (/[^A-Za-z0-9À-ÿ]/.test(password) && /[A-Z]/.test(password)) score += 1;
  return Math.min(score, 4) as Strength;
}

/**
 * The strength shown to the person: zxcvbn's score when it is ready, never above the basic rules.
 * A password the API would refuse is never shown as better than "Fraca".
 */
export function shownStrength(password: string, estimate: Strength | null, email = ""): Strength {
  const refused = newPasswordError(password, email) !== null;
  const base = estimate ?? basicStrength(password);
  if (!password) return 0;
  return (refused ? Math.min(base, 1) : Math.max(base, 2)) as Strength;
}
