import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";

import { EventShell, PublicEventPage } from "@/components/custom-events/public-event-page";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { apiBaseUrl } from "@/lib/api/client";
import { loadSession } from "@/lib/auth/session";
import { eventKindLabel, parsePublicEvent } from "@/lib/custom-events";
import { slugOk } from "@/lib/secret-santa";
import { SITE_NAME } from "@/lib/seo";

const DESCRIPTION = "Confirme a presença, deixe um recado e veja a lista de presentes.";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let title = "Evento";
  if (slugOk(slug)) {
    try {
      const response = await fetch(`${apiBaseUrl()}/api/event-pages/${encodeURIComponent(slug)}`, {
        headers: { accept: "application/json" },
        // A deleted, closed or expired event must stop previewing at once.
        cache: "no-store",
      });
      const event = response.ok ? parsePublicEvent(await response.json()) : null;
      // Only the title and the kind: the preview never shows the Pix or who answered.
      if (event) title = `${event.title} · ${eventKindLabel(event)}`;
    } catch {
      title = "Evento";
    }
  }
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: `/e/${slug}` },
    robots: { index: false, follow: false },
    openGraph: {
      title: `${title} · ${SITE_NAME}`,
      description: DESCRIPTION,
      url: `/e/${slug}`,
      type: "website",
      locale: "pt_BR",
      images: [{ url: "/og-v2.jpg", width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · ${SITE_NAME}`,
      description: DESCRIPTION,
      images: ["/og-v2.jpg"],
    },
  };
}

export default function EventRoute({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <EventShell>
      <Suspense fallback={<EventFallback />}>
        <EventContent params={params} />
      </Suspense>
    </EventShell>
  );
}

async function EventContent({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  // A Wishly session is optional: it only offers "Guardar na minha conta Wishly".
  const session = await loadSession();
  return <PublicEventPage key={slug} slug={slug} signedIn={session.status === "ok"} />;
}

function EventFallback() {
  return (
    <LoadingRegion label="Abrindo o evento">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
    </LoadingRegion>
  );
}
