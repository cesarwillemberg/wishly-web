import type { Metadata } from "next";

import { NotificationsPage } from "@/components/notifications/notifications-page";

export const metadata: Metadata = {
  title: "Avisos | Wishly",
  description: "Veja, organize e exclua os avisos de queda de preço das suas listas.",
  alternates: { canonical: "/notificacoes" },
};

export default function Page() {
  return <NotificationsPage />;
}
