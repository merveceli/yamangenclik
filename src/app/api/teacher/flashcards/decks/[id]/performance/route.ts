import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { calculateAccuracyPct, normalizeWordKey } from "@/lib/flashcards/types";
import { isStudentTargetedByAssignment } from "@/lib/flashcards/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const [
    { data: deck, error: deckErr },
    { data: assignments },
    { data: students },
    { data: cards },
    { data: sessions },
    { data: progressRows },
  ] = await Promise.all([
    supabase
      .from("flashcard_decks")
      .select("id, title, is_archived")
      .eq("id", id)
      .eq("school_id", teacher.school_id)
      .maybeSingle(),
    supabase
      .from("flashcard_assignments")
      .select(
        "id, target_type, target_class_ids, target_student_ids, starts_at, due_date, is_active"
      )
      .eq("deck_id", id)
      .eq("school_id", teacher.school_id),
    supabase
      .from("students")
      .select("id, class_id, class_name, school_number, first_name, last_name")
      .eq("school_id", teacher.school_id)
      .eq("is_active", true)
      .order("class_name", { ascending: true })
      .order("school_number", { ascending: true }),
    supabase
      .from("flashcards")
      .select("id, english, turkish")
      .eq("deck_id", id),
    supabase
      .from("flashcard_sessions")
      .select(
        "id, student_id, status, total_cards, known_count, review_count, accuracy_pct, last_studied_at, completed_at"
      )
      .eq("deck_id", id)
      .eq("school_id", teacher.school_id)
      .order("last_studied_at", { ascending: false }),
    supabase
      .from("flashcard_progress")
      .select(
        "student_id, word_key, english, turkish, status, known_count, review_count, attempts_count, last_studied_at"
      )
      .eq("deck_id", id)
      .eq("school_id", teacher.school_id),
  ]);

  if (deckErr || !deck) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  // Also include progress by word_key matching cards in this deck (in case a word was studied in another context)
  const deckCardKeys = new Set(
    (cards ?? []).map((c) => normalizeWordKey(c.english))
  );

  // Determine which students are targeted by any assignment on this deck (even if future/inactive include active first)
  const targetedStudentsMap = new Map<
    string,
    {
      id: string;
      classId: string;
      className: string;
      schoolNumber: string;
      fullName: string;
    }
  >();

  for (const s of students ?? []) {
    const isTargeted = (assignments ?? []).some((a) =>
      isStudentTargetedByAssignment(
        {
          ...a,
          starts_at: new Date(0).toISOString(), // include scheduled assignments in teacher report
          is_active: a.is_active,
        },
        s.id,
        s.class_id
      )
    );
    const hasSession = (sessions ?? []).some((sess) => sess.student_id === s.id);
    if (isTargeted || hasSession) {
      targetedStudentsMap.set(s.id, {
        id: s.id,
        classId: s.class_id,
        className: s.class_name ?? "",
        schoolNumber: s.school_number,
        fullName: `${s.first_name} ${s.last_name}`,
      });
    }
  }

  const targetedStudents = Array.from(targetedStudentsMap.values());

  // Aggregate hardest words across students
  const wordDifficultyMap = new Map<
    string,
    { english: string; turkish: string; reviewTotal: number; knownTotal: number; studentCount: number }
  >();

  for (const p of progressRows ?? []) {
    const key = p.word_key || normalizeWordKey(p.english);
    if (deckCardKeys.size > 0 && !deckCardKeys.has(key)) continue;
    const entry = wordDifficultyMap.get(key) ?? {
      english: p.english,
      turkish: p.turkish,
      reviewTotal: 0,
      knownTotal: 0,
      studentCount: 0,
    };
    entry.reviewTotal += p.review_count;
    entry.knownTotal += p.known_count;
    if (p.review_count > 0) entry.studentCount += 1;
    wordDifficultyMap.set(key, entry);
  }

  const hardestWords = Array.from(wordDifficultyMap.values())
    .filter((w) => w.reviewTotal > 0)
    .sort((a, b) => b.reviewTotal - a.reviewTotal)
    .slice(0, 10);

  // Build per-student rows
  const studentRows = targetedStudents.map((st) => {
    const stSessions = (sessions ?? []).filter((s) => s.student_id === st.id);
    const completed = stSessions.find((s) => s.status === "completed");
    const inProgress = stSessions.find((s) => s.status === "in_progress");
    const latest = completed ?? inProgress ?? null;

    const stProgress = (progressRows ?? []).filter(
      (p) => p.student_id === st.id && (deckCardKeys.size === 0 || deckCardKeys.has(p.word_key))
    );

    const knownWordsCount = stProgress.filter((p) => p.status === "known").length;
    const reviewWordsCount = stProgress.filter((p) => p.status === "review").length;
    const hardWords = stProgress
      .filter((p) => p.review_count > 0)
      .sort((a, b) => b.review_count - a.review_count)
      .map((p) => ({
        english: p.english,
        turkish: p.turkish,
        reviewCount: p.review_count,
        knownCount: p.known_count,
        status: p.status,
      }));

    const status: "completed" | "in_progress" | "not_started" = completed
      ? "completed"
      : inProgress
      ? "in_progress"
      : "not_started";

    return {
      studentId: st.id,
      fullName: st.fullName,
      className: st.className,
      schoolNumber: st.schoolNumber,
      status,
      sessionsCount: stSessions.length,
      knownCount:
        latest?.known_count ?? knownWordsCount,
      reviewCount:
        latest?.review_count ?? reviewWordsCount,
      accuracyPct:
        latest?.accuracy_pct ??
        calculateAccuracyPct(
          knownWordsCount,
          Math.max(knownWordsCount + reviewWordsCount, 1)
        ),
      lastStudiedAt: latest?.last_studied_at ?? null,
      completedAt: completed?.completed_at ?? null,
      hardWords,
    };
  });

  const completedStudentCount = studentRows.filter(
    (r) => r.status === "completed"
  ).length;
  const inProgressStudentCount = studentRows.filter(
    (r) => r.status === "in_progress"
  ).length;
  const notStartedStudentCount = studentRows.filter(
    (r) => r.status === "not_started"
  ).length;

  const activeRows = studentRows.filter((r) => r.status !== "not_started");
  const averageAccuracyPct =
    activeRows.length > 0
      ? Math.round(
          activeRows.reduce((sum, r) => sum + r.accuracyPct, 0) /
            activeRows.length
        )
      : 0;

  return NextResponse.json({
    deck: {
      id: deck.id,
      title: deck.title,
      isArchived: deck.is_archived,
      cardCount: (cards ?? []).length,
    },
    summary: {
      assignedStudentCount: studentRows.length,
      completedStudentCount,
      inProgressStudentCount,
      notStartedStudentCount,
      averageAccuracyPct,
    },
    hardestWords,
    studentRows,
  });
}
