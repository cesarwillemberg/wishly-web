/**
 * Address sent to Vercel Web Analytics and Speed Insights.
 *
 * Public share tokens (`/l/{token}`), invite codes (`/c/{code}`) and secret Santa group slugs
 * (`/g/{slug}`) open a list, a membership or a group to whoever holds them, so they are replaced
 * by the route name. The query string can carry a shared
 * product link (`/compartilhar?url=`) or a return path (`/entrar?next=`), so only campaign tags
 * (`utm_*`) are kept. The hash is dropped (old Flutter links carry the token there).
 */
const SECRET_SEGMENTS: Record<string, string> = {
  l: "[token]",
  c: "[code]",
  g: "[slug]",
  e: "[slug]",
};

export function redactInsightsUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw;
  }
  const parts = url.pathname.split("/");
  const placeholder = SECRET_SEGMENTS[parts[1] ?? ""];
  if (placeholder && parts.length > 2 && parts[2]) parts[2] = placeholder;
  url.pathname = parts.join("/");

  const kept = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (key.startsWith("utm_")) kept.append(key, value);
  }
  url.search = kept.toString();
  url.hash = "";
  return url.toString();
}
