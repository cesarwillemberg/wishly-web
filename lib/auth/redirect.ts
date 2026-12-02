import { NextResponse } from "next/server";

/**
 * Same-origin redirect with a relative `Location`. `request.url` may carry another host than the
 * one the browser used (`next start` reports `localhost`), and an absolute redirect to it is a
 * different origin: the CSP `form-action 'self'` then blocks the logout form, and the session cookie
 * is not sent. A relative location always resolves against the page the browser is on.
 */
export function relativeRedirect(path: string, status = 307) {
  return new NextResponse(null, { status, headers: { location: path } });
}
