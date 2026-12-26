"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Radio } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ActiveLiveCompetition } from "@/lib/live-competition";
import "./LiveCompetitionBanner.css";

interface LiveSessionRowPayload {
  id?: string;
  school_id?: string;
  join_code?: string;
  title?: string | null;
  unit_title?: string | null;
  team_names?: string[] | null;
  status?: string;
  is_active?: boolean;
  created_at?: string;
}

export default function LiveCompetitionBanner({
  schoolId,
  initialActiveSession,
}: {
  schoolId: string;
  initialActiveSession: ActiveLiveCompetition | null;
}) {
  const [activeSession, setActiveSession] =
    useState<ActiveLiveCompetition | null>(initialActiveSession);

  useEffect(() => {
    let mounted = true;

    async function fetchLatest() {
      try {
        const res = await fetch("/api/student/live-session", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          activeSession?: ActiveLiveCompetition | null;
        };
        if (mounted) {
          setActiveSession(json.activeSession ?? null);
        }
      } catch {
        // Silently ignore transient fetch hiccups
      }
    }

    // Immediate freshness check when student dashboard opens
    void fetchLatest();

    // Gentle polling fallback in case Realtime publication/RLS is not yet enabled
    const intervalId = window.setInterval(() => {
      void fetchLatest();
    }, 15000);

    // Supabase Realtime subscription on public.live_sessions
    let cleanupRealtime: (() => void) | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel(`live-competition-${schoolId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "live_sessions",
            filter: `school_id=eq.${schoolId}`,
          },
          (payload) => {
            if (!mounted) return;
            if (payload.eventType === "DELETE") {
              const oldId = (payload.old as { id?: string } | null)?.id;
              setActiveSession((prev) => (prev && prev.id === oldId ? null : prev));
              return;
            }
            const row = payload.new as LiveSessionRowPayload | null;
            if (!row || !row.id) {
              void fetchLatest();
              return;
            }
            const rowIsActive =
              typeof row.is_active === "boolean"
                ? row.is_active
                : row.status === "active";

            if (rowIsActive) {
              setActiveSession({
                id: row.id,
                schoolId: row.school_id ?? schoolId,
                joinCode: row.join_code ?? "",
                title: row.title?.trim() || "Canlı Sınıf Yarışması",
                unitTitle: row.unit_title ?? null,
                teamNames: Array.isArray(row.team_names) ? row.team_names : [],
                status: row.status ?? "active",
                isActive: true,
                createdAt: row.created_at ?? new Date().toISOString(),
              });
            } else {
              setActiveSession((prev) =>
                prev && prev.id === row.id ? null : prev
              );
            }
          }
        )
        .subscribe();

      cleanupRealtime = () => {
        void supabase.removeChannel(channel);
      };
    } catch {
      // Browser env vars unavailable; polling fallback handles updates
    }

    return () => {
      mounted = false;
      window.clearInterval(intervalId);
      cleanupRealtime?.();
    };
  }, [schoolId]);

  if (!activeSession) return null;

  const targetHref = activeSession.joinCode
    ? `/canli?kod=${encodeURIComponent(activeSession.joinCode)}`
    : "/canli";

  return (
    <div
      className="lcb-wrapper"
      role="status"
      aria-live="assertive"
      aria-label="Canlı sınıf yarışması bildirimi"
    >
      <Link href={targetHref} className="lcb-banner">
        <div className="lcb-left">
          <div className="lcb-icon" aria-hidden="true">
            <Radio size={20} strokeWidth={2.5} />
            <span className="lcb-ping" />
          </div>
          <div className="lcb-text">
            <div className="lcb-badge-row">
              <span className="lcb-live-badge">
                <span className="lcb-live-dot" />
                CANLI
              </span>
              {activeSession.joinCode && (
                <span className="lcb-code-pill">Kod: {activeSession.joinCode}</span>
              )}
              {activeSession.unitTitle && (
                <span className="lcb-sub">{activeSession.unitTitle}</span>
              )}
            </div>
            <p className="lcb-title">
              Hoca canlı sınıf yarışması başlattı! Hemen Katıl
            </p>
          </div>
        </div>

        <span className="lcb-cta">
          Hemen Katıl
          <ArrowRight size={16} strokeWidth={2.6} />
        </span>
      </Link>
    </div>
  );
}
