import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { parseArcadePackRow } from "@/lib/games/arcade-pack-shared";
import { deriveClassInfo } from "@/lib/auth/student-credentials";

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  className: string;
  bestScore: number;
  correctCount: number;
  wrongCount: number;
  durationSec: number;
  attemptCount: number;
}

export async function GET(request: NextRequest) {
  const activityId = request.nextUrl.searchParams.get("activityId")?.trim();
  if (!activityId) {
    return NextResponse.json({ entries: [] });
  }

  const admin = createSupabaseAdminClient();
  const { data: act } = await admin
    .from("activities")
    .select(
      "id, school_id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
    )
    .eq("id", activityId)
    .eq("type", "game")
    .eq("is_published", true)
    .maybeSingle();

  if (!act) {
    return NextResponse.json({ entries: [] });
  }

  const pack = parseArcadePackRow(act);
  if (pack?.payload.options && pack.payload.options.showLeaderboard === false) {
    return NextResponse.json({ hidden: true, entries: [] });
  }

  const { data: submissions } = await admin
    .from("activity_submissions")
    .select("student_id, score, correct_count, wrong_count, answers_json")
    .eq("activity_id", activityId)
    .order("score", { ascending: false })
    .limit(30);

  if (!submissions || submissions.length === 0) {
    return NextResponse.json({ entries: [] });
  }

  const studentIds = submissions.map((s) => s.student_id);
  const { data: students } = await admin
    .from("students")
    .select("id, first_name, last_name, class_name, gender")
    .eq("school_id", act.school_id)
    .in("id", studentIds);

  const studentMap = new Map((students ?? []).map((s) => [s.id, s]));

  const items = submissions
    .filter((s) => studentMap.has(s.student_id))
    .map((s) => {
      const st = studentMap.get(s.student_id)!;
      const meta = (s.answers_json ?? {}) as {
        bestScore?: number;
        lastDurationSec?: number;
        attemptCount?: number;
      };
      const first = (st.first_name ?? "Öğrenci").trim();
      const lastInitial = st.last_name?.trim()
        ? `${st.last_name.trim()[0]?.toUpperCase()}.`
        : "";
      const info = deriveClassInfo(st.class_name, st.gender);
      return {
        displayName: `${first} ${lastInitial}`.trim(),
        className: info.className || st.class_name || "",
        bestScore: Math.max(Number(s.score ?? 0), Number(meta.bestScore ?? 0)),
        correctCount: Number(s.correct_count ?? 0),
        wrongCount: Number(s.wrong_count ?? 0),
        durationSec: Number(meta.lastDurationSec ?? 0),
        attemptCount: Number(meta.attemptCount ?? 1),
      };
    })
    .sort((a, b) => b.bestScore - a.bestScore || a.durationSec - b.durationSec)
    .slice(0, 10)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  return NextResponse.json({ entries: items });
}
