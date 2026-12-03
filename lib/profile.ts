/** The profile the settings page edits: what the API returns, and what is still missing from it. */

export type ProfileAddress = {
  country: string;
  postalCode: string | null;
  state: string | null;
  city: string;
  district: string | null;
  street: string;
  number: string;
  complement: string | null;
};

export type Profile = {
  email: string;
  emailVerified: boolean;
  pendingEmail: string | null;
  displayName: string | null;
  fullName: string | null;
  birthDate: string | null;
  gender: string | null;
  /** `***.982.247-**`. The API never sends the whole number. */
  cpfMasked: string | null;
  address: ProfileAddress | null;
  profileComplete: boolean;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function parseAddress(value: unknown): ProfileAddress | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const country = text(record.country);
  const city = text(record.city);
  const street = text(record.street);
  const number = text(record.number);
  if (!country || !city || !street || !number) return null;
  return {
    country,
    postalCode: text(record.postal_code),
    state: text(record.state),
    city,
    district: text(record.district),
    street,
    number,
    complement: text(record.complement),
  };
}

export function parseProfile(value: unknown): Profile | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.email !== "string") return null;
  return {
    email: record.email,
    emailVerified: record.email_verified !== false,
    pendingEmail: text(record.pending_email),
    displayName: text(record.display_name),
    fullName: text(record.full_name),
    birthDate: text(record.birth_date),
    gender: text(record.gender),
    cpfMasked: text(record.cpf_masked),
    address: parseAddress(record.address),
    profileComplete: record.profile_complete !== false,
  };
}

/** What an older account still has to fill in, in the words the notice uses. */
export function missingProfile(profile: Profile): string[] {
  const missing: string[] = [];
  if (!profile.fullName) missing.push("nome completo");
  if (!profile.birthDate) missing.push("data de nascimento");
  if (!profile.gender) missing.push("gênero");
  const country = profile.address?.country ?? "BR";
  if (!profile.cpfMasked && country === "BR") missing.push("CPF");
  if (!profile.address) missing.push("endereço");
  return missing;
}

/** `1990-05-17` as `17/05/1990`. Anything else comes back as it is. */
export function formatBirthDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : iso;
}

/** "nome completo e CPF", "nome completo, CPF e endereço". */
export function joinList(items: string[]): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;
}
