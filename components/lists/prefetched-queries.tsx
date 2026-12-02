import { connection } from "next/server";
import type { ReactNode } from "react";

import { SeedQueries } from "@/components/lists/seed-queries";
import {
  fetchListsOnServer,
  fetchSnapshotOnServer,
  isDocumentRequest,
} from "@/lib/server-prefetch";

/**
 * On the first page load the browser would otherwise download the page, start React, and only
 * then ask for the lists. Here the server asks as soon as it starts rendering the page and streams
 * the answer inside the same response, so it is usually there by the time the client code runs.
 *
 * Nothing is awaited, so the page is not held back. The answers reach the browser as promises and
 * are used in place of its own first request (see SeedQueries); the cards still render only after
 * React has started in the browser, so nothing shows that cannot be clicked yet. Moves inside the
 * app skip all of this.
 */
export async function PrefetchedQueries({
  listId,
  children,
}: {
  listId?: string;
  children: ReactNode;
}) {
  if (!(await isDocumentRequest())) return children;
  await connection();
  return (
    <SeedQueries
      lists={fetchListsOnServer()}
      snapshot={listId ? { listId, data: fetchSnapshotOnServer(listId) } : null}
    >
      {children}
    </SeedQueries>
  );
}
