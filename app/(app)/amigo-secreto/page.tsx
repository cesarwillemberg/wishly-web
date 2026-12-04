import type { Metadata } from "next";

import { SantaGroupsPage } from "@/components/secret-santa/groups-page";

export const metadata: Metadata = {
  title: "Amigo secreto",
  description: "Organize um amigo secreto: monte o grupo, convide pelo WhatsApp e sorteie.",
  alternates: { canonical: "/amigo-secreto" },
};

export default function Page() {
  return <SantaGroupsPage />;
}
