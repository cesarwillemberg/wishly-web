/**
 * Whether a session token was opened with "Manter conectado". The API puts `rm` in the token it
 * issues. The browser never sees the token, so this runs on the server, on the person's own cookie,
 * only to give a renewed token (after a password or e-mail change) the same kind of cookie.
 * Nothing is trusted from it: the API checks the signature on every request.
 */
export function tokenRemembered(token: string): boolean {
  const body = token.split(".")[1];
  if (!body) return true;
  try {
    const json = Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");
    const payload = JSON.parse(json) as { rm?: unknown };
    return payload.rm !== false;
  } catch {
    return true;
  }
}
