import type { Metadata } from "next";

import { NewEventPage } from "@/components/events/new-event-page";

export const metadata: Metadata = {
  title: "Criar evento",
  description: "Escolha o tipo de evento: amigo secreto, chá de bebê, aniversário e outros.",
  alternates: { canonical: "/eventos/novo" },
};

export default function Page() {
  return <NewEventPage />;
}
