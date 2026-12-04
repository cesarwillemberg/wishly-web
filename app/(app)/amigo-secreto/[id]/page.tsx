import type { Metadata } from "next";

import { OrganizerPanel } from "@/components/secret-santa/organizer-panel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Amigo secreto",
    description: "Convide, acompanhe quem entrou e faça o sorteio.",
    alternates: { canonical: `/amigo-secreto/${id}` },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrganizerPanel key={id} groupId={id} />;
}
