import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";

import { ParticipantPage, ParticipantShell } from "@/components/secret-santa/participant-page";
import { LoadingRegion, Skeleton } from "@/components/ui/skeleton";
import { apiBaseUrl } from "@/lib/api/client";
import { loadSession } from "@/lib/auth/session";
import { parsePublicGroup, slugOk } from "@/lib/secret-santa";
import { SITE_NAME } from "@/lib/seo";

const DESCRIPTION = "Toque no seu nome para ver quem você tirou.";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let name: string | null = null;
  if (slugOk(slug)) {
    try {
      const response = await fetch(`${apiBaseUrl()}/api/secret-santa/${encodeURIComponent(slug)}`, {
        headers: { accept: "application/json" },
        // A deleted or expired group must stop previewing at once.
        cache: "no-store",
      });
      if (response.ok) name = parsePublicGroup(await response.json())?.name ?? null;
    } catch {
      name = null;
    }
  }
  // Only the group name: the preview never says anything about the draw.
  const title = name ? `Amigo secreto ${name}` : "Amigo secreto";
  return {
    title,
    description: DESCRIPTION,
    alternates: { canonical: `/g/${slug}` },
    robots: { index: false, follow: false },
    openGraph: {
      title: `${title} · ${SITE_NAME}`,
      description: DESCRIPTION,
      url: `/g/${slug}`,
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

export default function GroupRoute({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense fallback={<GroupFallback />}>
      <GroupContent params={params} />
    </Suspense>
  );
}

async function GroupContent({ params }: { params: Promise<{ slug: string }> }) {
  await io();
  const { slug } = await params;
  // A Wishly session is optional here; it only offers "Usar uma lista minha".
  const session = await loadSession();
  return <ParticipantPage key={slug} slug={slug} signedIn={session.status === "ok"} />;
}

function GroupFallback() {
  return (
    <ParticipantShell>
      <LoadingRegion label="Abrindo o amigo secreto">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-6 h-40 w-full rounded-2xl" />
      </LoadingRegion>
    </ParticipantShell>
  );
}
