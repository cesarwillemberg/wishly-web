"use client";

import { Bell } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { pop, useOnChange } from "@/components/motion/feedback";
import { NotificationsDrawer } from "@/components/notifications/notifications-drawer";
import { useNotifications } from "@/components/notifications/use-notifications";
import { badgeText } from "@/lib/notifications";
import { TOUR_TARGETS } from "@/lib/onboarding";

/** Price-drop alerts. `tone` picks the colors for the brand header or the paper header. */
export function NotificationsBell({ tone }: { tone: "brand" | "paper" }) {
  const [open, setOpen] = useState(false);
  const notifications = useNotifications("active");
  const close = useCallback(() => setOpen(false), []);

  // The count is the API's, over every unread notification, and only shown once it is known.
  const unread = notifications.data?.unread ?? 0;
  const badge = badgeText(unread);
  // A new unread notice makes the badge pop; reading them takes it away quietly.
  const badgeRef = useRef<HTMLSpanElement>(null);
  useOnChange(unread, (before) => {
    if (unread > before) pop(badgeRef.current, 0.5);
  });

  return (
    <>
      <button
        type="button"
        aria-label={badge ? `Avisos, ${unread} sem ler` : "Avisos"}
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Avisos"
        data-tour={TOUR_TARGETS.notifications}
        onClick={() => setOpen(true)}
        className={
          tone === "brand"
            ? "relative grid size-12 shrink-0 cursor-pointer place-items-center rounded-lg text-brand-cream outline-none hover:bg-white/10 focus-visible:ring-[1.4px] focus-visible:ring-accent"
            : "relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-control bg-cream text-ink outline-none hover:bg-paper focus-visible:ring-[1.4px] focus-visible:ring-accent"
        }
      >
        <Bell className="size-5" />
        {badge ? (
          <span
            ref={badgeRef}
            aria-hidden
            data-testid="notifications-badge"
            data-motion="badge"
            className={`absolute top-1 right-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] leading-none font-bold text-on-accent ring-2 ${tone === "brand" ? "ring-brand" : "ring-cream"}`}
          >
            {badge}
          </span>
        ) : null}
      </button>
      <NotificationsDrawer open={open} onClose={close} />
    </>
  );
}
