"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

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

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
