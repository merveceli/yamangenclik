import { createSupabaseAdminClient } from "@/lib/supabase/server";

export interface ActiveLiveCompetition {
  id: string;
  schoolId: string;
  joinCode: string;
  title: string;
  unitTitle: string | null;
  teamNames: string[];
  status: string;
  isActive: boolean;
  createdAt: string;
}

/**
 * Generates a readable 6-char uppercase join code (omitting easily confused chars).
 */
export function generateLiveJoinCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

/**
 * Reads the latest active live class competition for a school.
 * Works both before and after the `20261226_live_competition_active.sql` migration.
 */
export async function getActiveLiveCompetitionForSchool(
  schoolId: string
): Promise<ActiveLiveCompetition | null> {
  if (!schoolId) return null;

  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("live_sessions")
      .select("id, school_id, join_code, title, unit_title, team_names, status, is_active, created_at")
      .eq("school_id", schoolId)
      .or("is_active.eq.true,status.eq.active")
      .order("created_at", { ascending: false })
      .limit(1);

    if (!error && data && data.length > 0) {
      const row = data[0];
      if (row.is_active === false && row.status !== "active") return null;
      return {
        id: row.id,
        schoolId: row.school_id,
        joinCode: row.join_code,
        title: row.title?.trim() || "Canlı Sınıf Yarışması",
        unitTitle: row.unit_title ?? null,
        teamNames: Array.isArray(row.team_names) ? row.team_names : [],
        status: row.status,
        isActive: row.is_active ?? row.status === "active",
        createdAt: row.created_at,
      };
    }

    // Fallback when migration columns (`is_active`, `title`, etc.) are not yet present
    if (error) {
      const { data: fallbackRows, error: fbErr } = await admin
        .from("live_sessions")
        .select("id, school_id, join_code, status, created_at")
        .eq("school_id", schoolId)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1);

      if (fbErr || !fallbackRows || fallbackRows.length === 0) return null;
      const row = fallbackRows[0];
      return {
        id: row.id,
        schoolId: row.school_id,
        joinCode: row.join_code,
        title: "Canlı Sınıf Yarışması",
        unitTitle: null,
        teamNames: [],
        status: row.status,
        isActive: true,
        createdAt: row.created_at,
      };
    }

    return null;
  } catch {
    return null;
  }
}
