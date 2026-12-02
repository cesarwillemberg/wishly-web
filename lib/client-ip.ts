/**
 * Headers that let the API rate-limit by the visitor instead of by this server.
 * The API only trusts them when the secret matches its own `WISHLY_BFF_SECRET`.
 */
export function clientIpHeaders(
  request: Pick<Request, "headers">,
  secret: string | undefined = process.env.WISHLY_BFF_SECRET,
): Record<string, string> {
  const key = secret?.trim();
  if (!key) return {};
  const raw =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0] ?? "";
  const ip = raw.trim();
  if (!/^[0-9A-Fa-f:.]{3,45}$/.test(ip) || !/[.:]/.test(ip)) return {};
  return { "x-wishly-proxy-secret": key, "x-wishly-client-ip": ip };
}
