"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import { fetchLists, fetchSnapshot } from "@/lib/client-api";
import type { ListSnapshot, WishList } from "@/lib/domain";

/**
 * A promise sent by the server reaches the browser as a React thenable, which only promises
 * `then`; this turns it into a value, or null when it failed.
 */
function settle<T>(value: PromiseLike<T | null>): Promise<T | null> {
  return new Promise((resolve) => value.then(resolve, () => resolve(null)));
}

/**
 * Starts the "lists" and "list" queries with the answers the server is already fetching, before
 * the page below mounts its own useQuery. React Query then sees a request in flight and waits for
 * it instead of asking again. A null answer means the server could not get it (no session, an
 * error, a timeout), and the browser asks by itself, which also keeps the usual handling of an
 * expired session.
 *
 * The query is "pending" on the server render and on the first browser render alike, so the
 * HTML and hydration agree; the data arrives afterwards.
 */
export function SeedQueries({
  lists,
  snapshot,
  children,
}: {
  lists: Promise<WishList[] | null>;
  snapshot: { listId: string; data: Promise<ListSnapshot | null> } | null;
  children: ReactNode;
}) {
  const client = useQueryClient();
  useState(() => {
    // Runs once, during the first render, so it is in place before any child query mounts. The
    // server render only needs "pending", which the queries already are without any data.
    if (typeof window === "undefined") return null;
    if (client.getQueryData(["lists"]) === undefined) {
      void client.prefetchQuery({
        queryKey: ["lists"],
        queryFn: async () => (await settle(lists)) ?? fetchLists(),
      });
    }
    if (snapshot && client.getQueryData(["list", snapshot.listId]) === undefined) {
      const { listId, data } = snapshot;
      void client.prefetchQuery({
        queryKey: ["list", listId],
        queryFn: async () => (await settle(data)) ?? fetchSnapshot(listId),
      });
    }
    return null;
  });
  return children;
}
