import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CreateEvent } from "@/components/custom-events/create-event";
import { customKindOf, KIND_INFO } from "@/lib/custom-events";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tipo: string }>;
}): Promise<Metadata> {
  const { tipo } = await params;
  const kind = customKindOf(tipo);
  return {
    title: kind ? `Criar ${KIND_INFO[kind].label.toLowerCase()}` : "Criar evento",
    description:
      "Crie a página do evento: lista de presentes, Pix, confirmação de presença e recados.",
    alternates: { canonical: `/eventos/novo/${tipo}` },
  };
}

export default async function Page({ params }: { params: Promise<{ tipo: string }> }) {
  const { tipo } = await params;
  const kind = customKindOf(tipo);
  if (!kind) notFound();
  return <CreateEvent key={kind} kind={kind} />;
}
