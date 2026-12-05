import type { Metadata } from "next";

import { AllListsPage } from "@/components/lists/all-lists-page";
import { PrefetchedQueries } from "@/components/lists/prefetched-queries";

export const metadata: Metadata = {
  title: "Suas listas",
  description: "Todas as listas de desejos da sua conta Wishly.",
  alternates: { canonical: "/listas" },
};

export default function Page() {
  return (
    <PrefetchedQueries>
      <AllListsPage />
    </PrefetchedQueries>
  );
}
