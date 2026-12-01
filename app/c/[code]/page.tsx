import { io } from "next/cache";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { InvitePage } from "@/components/lists/invite-page";
import { loadSession } from "@/lib/auth/session";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return {
    title: "Convite",
    description: "Convite para colaborar em uma lista do Wishly.",
    alternates: { canonical: `/c/${code}` },
    robots: { index: false, follow: false },
  };
}

export default function InviteRoute({ params }: { params: Promise<{ code: string }> }) {
  return (
    <Suspense fallback={<InviteFallback />}>
      <InviteContent params={params} />
    </Suspense>
  );
}

async function InviteContent({ params }: { params: Promise<{ code: string }> }) {
  await io();
  const { code } = await params;
  const session = await loadSession();
  if (session.status === "invalid") {
    const next = `/c/${code}`;
    redirect(`/api/auth/clear?next=${encodeURIComponent(next)}`);
  }

  return (
    <InvitePage
      key={code}
      token={code}
      sessionStatus={
        session.status === "ok"
          ? "ok"
          : session.status === "unreachable"
            ? "unreachable"
            : "anonymous"
      }
    />
  );
}

function InviteFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-paper px-5 py-12">
      <p className="text-base text-muted" role="status">
        Carregando convite…
      </p>
    </main>
  );
}
