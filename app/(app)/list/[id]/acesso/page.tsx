import type { Metadata } from "next";
import Link from "next/link";

import { AccessManagement } from "@/components/lists/access-management";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: "Gerenciar acesso | Wishly",
    description: "Gerencie participantes e links de acesso à lista.",
    alternates: { canonical: `/list/${id}/acesso` },
  };
}

export default async function AccessPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="mx-auto w-full max-w-4xl">
      <Link
        href={`/list/${id}`}
        className="inline-flex min-h-11 items-center rounded-lg text-sm font-semibold text-accent underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[1.4px] focus-visible:ring-accent"
      >
        Voltar para a lista
      </Link>
      <AccessManagement listId={id} />
    </div>
  );
}
