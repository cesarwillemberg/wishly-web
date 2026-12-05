import type { Metadata } from "next";

import { EventsPage } from "@/components/events/events-page";

export const metadata: Metadata = {
  title: "Meus eventos",
  description: "Os eventos que você organiza ou de que participa.",
  alternates: { canonical: "/eventos" },
};

export default function Page() {
  return <EventsPage />;
}
