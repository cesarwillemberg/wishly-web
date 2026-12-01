import type { Metadata } from "next";

import { ShareIn } from "@/components/lists/share-in";
import { parseSharedLink } from "@/lib/share";

export const metadata: Metadata = {
  title: "Adicionar da web",
  description: "Guardar um link compartilhado pelo navegador.",
  alternates: { canonical: "/compartilhar" },
};

export default async function ShareInPage({ searchParams }: PageProps<"/compartilhar">) {
  const { url, title } = parseSharedLink(await searchParams);
  return <ShareIn key={`${url}|${title}`} url={url} title={title} />;
}
