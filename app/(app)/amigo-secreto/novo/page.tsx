import type { Metadata } from "next";

import { CreateSantaWizard } from "@/components/secret-santa/create-wizard";

export const metadata: Metadata = {
  title: "Criar amigo secreto",
  description: "Crie um amigo secreto em três passos.",
  alternates: { canonical: "/amigo-secreto/novo" },
};

export default function Page() {
  return <CreateSantaWizard />;
}
