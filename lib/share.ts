export type SharedLink = { url: string; title: string };

const URL_PATTERN = /https?:\/\/[^\s<>"']+/i;
// Punctuation that usually trails a link in a sentence, not part of it.
const TRAILING = /[.,;:!?)\]}»”’]+$/;

function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === "string" ? raw.trim() : "";
}

function findUrl(value: string): { url: string; raw: string } {
  const raw = URL_PATTERN.exec(value)?.[0] ?? "";
  return { url: raw.replace(TRAILING, ""), raw };
}

/**
 * Reads what the browser or the Android share sheet sent. Android often puts the link inside
 * `text` ("Veja isto https://loja.com/p/1"), so the first http(s) link of `url` or `text` wins.
 * The title falls back to the rest of `text` when the share sheet sent no `title`.
 */
export function parseSharedLink(params: {
  url?: string | string[];
  text?: string | string[];
  title?: string | string[];
}): SharedLink {
  const rawUrl = first(params.url);
  const text = first(params.text);
  const fromUrl = findUrl(rawUrl);
  const found = fromUrl.url ? fromUrl : findUrl(text);
  const url = found.url;
  let title = first(params.title);
  if (!title && text) {
    title = text
      .replace(found.raw, "")
      .replace(/\s+/g, " ")
      .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, "")
      .trim();
  }
  return { url, title: title.slice(0, 200) };
}
