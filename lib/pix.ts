/**
 * The static Pix QR code ("BR Code", EMV QRCPS-MPM from the Banco Central's manual): the key, the
 * receiver's name and city, no amount. Anyone pays from their bank app; nothing passes through
 * Wishly. Built here, in the browser, from what the event page already shows.
 */

/** The receiver's name and city as the BR Code takes them: no accents, at most 25 and 15 characters. */
export const MAX_PIX_NAME = 25;
export const MAX_PIX_CITY = 15;

function field(id: string, value: string): string {
  return `${id}${String(value.length).padStart(2, "0")}${value}`;
}

/** ASCII only: accents dropped, anything else outside letters, digits and simple punctuation removed. */
export function pixText(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 .,\-/@&]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max)
    .trim();
}

/** CRC-16/CCITT-FALSE (polynomial 0x1021, start 0xFFFF), as four upper-case hex digits. */
export function crc16(payload: string): string {
  let crc = 0xffff;
  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** The "Pix copia e cola" text. Null when something required is missing. */
export function pixPayload(input: { key: string; name: string; city: string }): string | null {
  const key = input.key.trim();
  const name = pixText(input.name, MAX_PIX_NAME);
  const city = pixText(input.city, MAX_PIX_CITY);
  if (!key || !name || !city || key.length > 77) return null;
  const account = field("00", "br.gov.bcb.pix") + field("01", key);
  const body =
    field("00", "01") +
    field("26", account) +
    field("52", "0000") +
    field("53", "986") +
    field("58", "BR") +
    field("59", name) +
    field("60", city) +
    field("62", field("05", "***")) +
    "6304";
  return body + crc16(body);
}

export type PixKeyType = "cpf" | "cnpj" | "email" | "phone" | "random";

/** How the key is shown: CPF and CNPJ with their dots, a phone with its DDD. */
export function formatPixKey(key: string, type: PixKeyType): string {
  if (type === "cpf" && /^\d{11}$/.test(key)) {
    return key.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
  }
  if (type === "cnpj" && /^\d{14}$/.test(key)) {
    return key.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");
  }
  if (type === "phone") {
    const match = /^\+55(\d{2})(\d{4,5})(\d{4})$/.exec(key);
    if (match) return `+55 (${match[1]}) ${match[2]}-${match[3]}`;
  }
  return key;
}

export const PIX_KEY_LABELS: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  phone: "Celular",
  random: "Chave aleatória",
};

/** A key typed in the form looks like a CPF: 11 digits, with or without dots and dash. */
export function looksLikeCpf(value: string): boolean {
  const raw = value.trim();
  return /^[\d.\-\s]+$/.test(raw) && raw.replace(/\D/g, "").length === 11 && !raw.startsWith("(");
}
