"use client";

import { QueryClient, QueryClientProvider, isServer } from "@tanstack/react-query";
import type { ReactNode } from "react";

function createClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 5_000 },
    },
  });
  // The list of lists changes mostly through this person's own actions, which invalidate it.
  // Returning to the tab or moving between pages inside this window reuses it instead of asking again.
  client.setQueryDefaults(["lists"], { staleTime: 30_000 });
  return client;
}

let browserClient: QueryClient | undefined;

/**
 * One client per server request, and one for the whole life of the page in the browser. Keeping it
 * in state instead would lose it when React throws away a first render that suspended while
 * hydrating, and with it the queries started from the server (see SeedQueries).
 */
function getClient() {
  if (isServer) return createClient();
  browserClient ??= createClient();
  return browserClient;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={getClient()}>{children}</QueryClientProvider>;
}
