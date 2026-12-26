import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";

export interface GameAttemptEntry {
  attempt: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  durationSec: number;
  completedAt: string;
}

export interface TeacherGameResultRow {
  studentId: string;
  fullName: string;
  schoolNumber: string | null;
  className: string;
  gender: string;
  attemptCount: number;
  score: number;
  bestScore: number;
  correctCount: number;
  wrongCount: number;
  durationSec: number;
  completedAt: string;
  attempts: GameAttemptEntry[];
}

interface StoredSubmissionMeta {
  attemptCount?: number;
  lastDurationSec?: number;
  bestScore?: number;
  attempts?: GameAttemptEntry[];
}

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const activityId = request.nextUrl.searchParams.get("activityId")?.trim();
  if (!activityId) {
    return NextResponse.json(
      { error: "Aktivite ID gerekli." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: activity, error: actErr } = await admin
    .from("activities")
    .select("id, title, school_id, type")
    .eq("id", activityId)
    .eq("school_id", teacher.school_id)
    .eq("type", "game")
    .maybeSingle();

  if (actErr || !activity) {
    return NextResponse.json({ error: "Oyun bulunamadı." }, { status: 404 });
  }

  const { data: submissions, error: subErr } = await admin
    .from("activity_submissions")
    .select(
      "id, student_id, score, correct_count, wrong_count, answers_json, completed_at"
    )
    .eq("activity_id", activityId)
    .order("completed_at", { ascending: false });

  if (subErr) {
    return NextResponse.json({ error: subErr.message }, { status: 500 });
  }

  const studentIds = Array.from(
    new Set((submissions ?? []).map((s) => s.student_id).filter(Boolean))
  );

  const studentMap = new Map<
    string,
    {
      first_name: string | null;
      last_name: string | null;
      school_number: string | null;
      class_name: string | null;
      gender: string | null;
    }
  >();

  if (studentIds.length > 0) {
    const { data: students } = await admin
      .from("students")
      .select("id, first_name, last_name, school_number, class_name, gender")
      .eq("school_id", teacher.school_id)
      .in("id", studentIds);

    for (const st of students ?? []) {
      studentMap.set(st.id, st);
    }
  }

  const rows: TeacherGameResultRow[] = (submissions ?? [])
    .filter((sub) => studentMap.has(sub.student_id))
    .map((sub) => {
      const st = studentMap.get(sub.student_id)!;
      const info = deriveClassInfo(st.class_name, st.gender);
      const meta = (sub.answers_json ?? {}) as StoredSubmissionMeta;
      const attempts = Array.isArray(meta.attempts) ? meta.attempts : [];
      const attemptCount = Number(meta.attemptCount ?? (attempts.length || 1));
      const latestAttempt = attempts[attempts.length - 1];
      const durationSec = Number(
        meta.lastDurationSec ?? latestAttempt?.durationSec ?? 0
      );
      const bestScore = Math.max(
        Number(sub.score ?? 0),
        Number(meta.bestScore ?? 0)
      );

      return {
        studentId: sub.student_id,
        fullName:
          `${st.first_name ?? ""} ${st.last_name ?? ""}`.trim() || "Öğrenci",
        schoolNumber: st.school_number ?? null,
        className: info.className || st.class_name || "—",
        gender: info.gender || st.gender || "",
        attemptCount,
        score: Number(sub.score ?? 0),
        bestScore,
        correctCount: Number(sub.correct_count ?? 0),
        wrongCount: Number(sub.wrong_count ?? 0),
        durationSec,
        completedAt: sub.completed_at,
        attempts,
      };
    });

  return NextResponse.json({
    activityId: activity.id,
    title: activity.title,
    results: rows,
  });
}
