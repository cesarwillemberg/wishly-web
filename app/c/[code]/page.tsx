import { io } from "next/cache";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { InvitePage } from "@/components/lists/invite-page";
import { InviteBodySkeleton } from "@/components/lists/skeletons";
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
      <section className="w-full max-w-lg rounded-2xl border border-line bg-cream p-6 shadow-sm sm:p-9">
        <p className="text-xs font-bold tracking-[1.2px] text-muted uppercase">Wishly</p>
        <h1 className="mt-3 font-display text-3xl text-ink">Convite para uma lista</h1>
        <InviteBodySkeleton />
      </section>
    </main>
  );
}
