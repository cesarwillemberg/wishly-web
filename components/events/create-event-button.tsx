import { Plus } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

/** "Criar evento": goes to the choice of the kind of event (`/eventos/novo`). */
export function CreateEventButton({ variant = "default" }: { variant?: "default" | "outline" }) {
  return (
    <Button asChild variant={variant}>
      <Link href="/eventos/novo">
        <Plus />
        Criar evento
      </Link>
    </Button>
  );
}
