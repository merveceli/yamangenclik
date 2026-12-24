"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ArrowUpRight, BellRing, Sparkles } from "lucide-react";
import type { PoolNotificationSummary } from "@/lib/notifications";
import "./PoolNotificationBanner.css";

export default function PoolNotificationBanner({
  initialNotification,
  onUnreadChange,
}: {
  initialNotification: PoolNotificationSummary | null;
  onUnreadChange?: (hasUnread: boolean) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [notification, setNotification] =
    useState<PoolNotificationSummary | null>(initialNotification);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    onUnreadChange?.(Boolean(notification));
  }, [notification, onUnreadChange]);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const res = await fetch("/api/student/notifications", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          notification?: PoolNotificationSummary | null;
        };
        if (active) {
          setNotification(data.notification ?? null);
        }
      } catch {
        // silently ignore network hiccups
      }
    }
    refresh();
    return () => {
      active = false;
    };
  }, [pathname]);

  if (!notification) return null;

  async function handleClick() {
    if (!notification || marking) return;
    setMarking(true);

    const idsToMark = notification.notificationIds;
    const recentWordIds = notification.wordIds.slice(0, 40);
    const targetUrl =
      recentWordIds.length > 0 && recentWordIds.length <= 20
        ? `/sozluk?tab=havuz&yeni=1&ids=${encodeURIComponent(
            recentWordIds.join(",")
          )}`
        : notification.targetUrl || "/sozluk?tab=havuz&yeni=1";

    try {
      await fetch("/api/student/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationIds: idsToMark }),
      });
    } catch {
      // navigate even if marking fails transiently
    } finally {
      setNotification(null);
      setMarking(false);
      router.push(targetUrl);
    }
  }

  return (
    <div className="pnb-wrapper" role="region" aria-label="Yeni kelime bildirimi">
      <button
        type="button"
        className="pnb-card"
        onClick={handleClick}
        disabled={marking}
      >
        <div className="pnb-left">
          <div className="pnb-icon-box" aria-hidden="true">
            <BellRing size={20} strokeWidth={2.4} />
            <span className="pnb-pulse" />
          </div>
          <div className="pnb-content">
            <div className="pnb-badge-row">
              <span className="pnb-badge">
                <Sparkles size={11} />
                Yeni Bildirim
              </span>
              <span className="pnb-count-pill">
                +{notification.hasToday
                  ? notification.todayWordCount
                  : notification.totalWordCount}{" "}
                Kelime
              </span>
            </div>
            <p className="pnb-message">{notification.message}</p>
          </div>
        </div>

        <span className="pnb-cta">
          {marking ? "Açılıyor..." : "Kelimelere Git"}
          <ArrowUpRight size={16} strokeWidth={2.6} />
        </span>
      </button>
    </div>
  );
}
