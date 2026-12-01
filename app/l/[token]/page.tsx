import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";

import { PublicList } from "@/components/lists/public-list";
import { apiBaseUrl } from "@/lib/api/client";
import { SITE_NAME } from "@/lib/seo";
import {
  parseSharePreview,
  shareDescription,
  shareTokenOk,
  type SharePreview,
} from "@/lib/share-preview";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  let preview: SharePreview | null = null;
  if (shareTokenOk(token)) {
    try {
      const response = await fetch(`${apiBaseUrl()}/api/share/${encodeURIComponent(token)}`, {
        headers: { accept: "application/json" },
        // Revoked or regenerated links must stop previewing right away, so never reuse a cached copy.
        cache: "no-store",
      });
      if (response.ok) preview = parseSharePreview(await response.json());
    } catch {
      preview = null;
    }
  }
  const title = preview?.name ?? "Lista compartilhada";
  const description = preview
    ? shareDescription(preview)
    : "Uma lista de desejos compartilhada no Wishly.";
  const canonical = `/l/${token}`;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} · ${SITE_NAME}`,
      description,
      url: canonical,
      type: "website",
      locale: "pt_BR",
      images: [{ url: "/og-v2.jpg", width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · ${SITE_NAME}`,
      description,
      images: ["/og-v2.jpg"],
    },
  };
}

export default function SharedRoute({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<SharedFallback />}>
      <SharedContent params={params} />
    </Suspense>
  );
}

async function SharedContent({ params }: { params: Promise<{ token: string }> }) {
  await io();
  const { token } = await params;
  return <PublicList key={token} shareToken={token} />;
}

function SharedFallback() {
  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <header className="bg-brand pt-[env(safe-area-inset-top)]">
        <div className="h-16" />
      </header>
      <p className="px-6 py-8 text-muted" role="status">
        Carregando a lista…
      </p>
    </div>
  );
}
