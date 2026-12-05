import type { Metadata } from "next";

import { OrganizerEventPanel } from "@/components/custom-events/organizer-event-panel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Evento",
    description: "Publique, convide, acompanhe as respostas e a lista do seu evento.",
    alternates: { canonical: `/eventos/${id}` },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrganizerEventPanel key={id} eventId={id} />;
}
