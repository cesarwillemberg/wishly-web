/**
 * Login CSRF guard for the auth Route Handlers. They do not need a cookie, so `SameSite` does not
 * protect them: another site could post a form whose `text/plain` body happens to be JSON and sign
 * the visitor into the attacker's account. A cross-site page cannot send `application/json`
 * without a CORS preflight, which this site never allows, and browsers mark such requests with
 * `Sec-Fetch-Site: cross-site`.
 */
export function rejectsCrossSiteJson(request: Pick<Request, "headers">): boolean {
  if (request.headers.get("sec-fetch-site") === "cross-site") return true;
  const type = request.headers.get("content-type") ?? "";
  return type.split(";")[0]?.trim().toLowerCase() !== "application/json";
}

/** Same check for plain form posts (logout): only the browser's cross-site marker is refused. */
export function isCrossSite(request: Pick<Request, "headers">): boolean {
  return request.headers.get("sec-fetch-site") === "cross-site";
}
