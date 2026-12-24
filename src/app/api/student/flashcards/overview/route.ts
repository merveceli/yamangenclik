import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  extractUnitTitle,
  type StudentAssignedDeckSummary,
  type StudentFlashcardSessionSummary,
  type StudentFlashcardStats,
} from "@/lib/flashcards/types";
import { isStudentTargetedByAssignment } from "@/lib/flashcards/server";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const todayStart = new Date();
  todayStart.setUTCHours(0, 0, 0, 0);

  const [
    { data: assignments, error: assignErr },
    { data: sessions, error: sessionsErr },
    { data: progressRows, error: progressErr },
    { data: poolWords, error: poolErr },
    { count: notebookCount },
    { data: studentRow },
  ] = await Promise.all([
    admin
      .from("flashcard_assignments")
      .select(
        "id, deck_id, teacher_id, target_type, target_class_ids, target_student_ids, instructions, starts_at, due_date, is_active, created_at, flashcard_decks(id, title, description, unit_id, topic_label, is_archived, units(title), teachers(full_name), flashcards(id))"
      )
      .eq("school_id", session.schoolId)
      .eq("is_active", true)
      .order("created_at", { ascending: false }),
    admin
      .from("flashcard_sessions")
      .select(
        "id, source_type, deck_id, assignment_id, deck_title, status, total_cards, known_count, review_count, accuracy_pct, current_index, round_number, started_at, last_studied_at, completed_at"
      )
      .eq("student_id", session.studentId)
      .order("last_studied_at", { ascending: false })
      .limit(100),
    admin
      .from("flashcard_progress")
      .select("word_key, status, last_result, last_studied_at")
      .eq("student_id", session.studentId),
    admin
      .from("words")
      .select("id, unit_id, units(title)")
      .eq("school_id", session.schoolId)
      .eq("status", "approved"),
    admin
      .from("student_vocabulary_notebook")
      .select("id", { count: "exact", head: true })
      .eq("student_id", session.studentId),
    admin
      .from("students")
      .select("daily_word_goal")
      .eq("id", session.studentId)
      .maybeSingle(),
  ]);

  if (assignErr || sessionsErr || progressErr || poolErr) {
    const errMsg =
      assignErr?.message ||
      sessionsErr?.message ||
      progressErr?.message ||
      poolErr?.message ||
      "Veriler yüklenemedi.";
    return NextResponse.json({ error: errMsg }, { status: 500 });
  }

  const allSessions = (sessions ?? []) as Array<{
    id: string;
    source_type: "deck" | "pool" | "notebook";
    deck_id: string | null;
    assignment_id: string | null;
    deck_title: string;
    status: "in_progress" | "completed";
    total_cards: number;
    known_count: number;
    review_count: number;
    accuracy_pct: number;
    current_index: number;
    round_number: number;
    started_at: string;
    last_studied_at: string;
    completed_at: string | null;
  }>;

  // Map latest session per deckId
  const sessionsByDeck = new Map<string, typeof allSessions>();
  for (const s of allSessions) {
    if (!s.deck_id) continue;
    const arr = sessionsByDeck.get(s.deck_id) ?? [];
    arr.push(s);
    sessionsByDeck.set(s.deck_id, arr);
  }

  // Deduplicate assigned decks (pick latest active assignment per deck)
  const seenDeckIds = new Set<string>();
  const assignedDecks: StudentAssignedDeckSummary[] = [];

  for (const a of assignments ?? []) {
    if (
      !isStudentTargetedByAssignment(a, session.studentId, session.classId)
    ) {
      continue;
    }
    const deck = Array.isArray(a.flashcard_decks)
      ? a.flashcard_decks[0]
      : a.flashcard_decks;
    if (!deck || deck.is_archived) continue;
    if (seenDeckIds.has(deck.id)) continue;
    seenDeckIds.add(deck.id);

    const teacherRel = Array.isArray(deck.teachers)
      ? deck.teachers[0]
      : deck.teachers;
    const cardsArr = Array.isArray(deck.flashcards) ? deck.flashcards : [];
    const deckSessions = sessionsByDeck.get(deck.id) ?? [];
    const inProgress = deckSessions.find((s) => s.status === "in_progress");
    const latestCompleted = deckSessions.find((s) => s.status === "completed");
    const latest = inProgress ?? latestCompleted ?? null;

    assignedDecks.push({
      assignmentId: a.id,
      deckId: deck.id,
      title: deck.title,
      description: deck.description,
      unitId: deck.unit_id,
      unitTitle: extractUnitTitle(deck.units) ?? deck.topic_label ?? null,
      teacherName: teacherRel?.full_name ?? "Öğretmen",
      cardCount: cardsArr.length,
      instructions: a.instructions,
      startsAt: a.starts_at,
      dueDate: a.due_date,
      status: inProgress
        ? "in_progress"
        : latestCompleted
        ? "completed"
        : "not_started",
      latestSessionId: latest?.id ?? null,
      knownCount: latest?.known_count ?? 0,
      reviewCount: latest?.review_count ?? 0,
      accuracyPct: latest?.accuracy_pct ?? 0,
      completedAt: latestCompleted?.completed_at ?? null,
      lastStudiedAt: latest?.last_studied_at ?? null,
    });
  }

  const mapSession = (
    s: (typeof allSessions)[number]
  ): StudentFlashcardSessionSummary => ({
    id: s.id,
    sourceType: s.source_type,
    deckId: s.deck_id,
    assignmentId: s.assignment_id,
    deckTitle: s.deck_title,
    status: s.status,
    totalCards: s.total_cards,
    knownCount: s.known_count,
    reviewCount: s.review_count,
    accuracyPct: s.accuracy_pct,
    currentIndex: s.current_index,
    roundNumber: s.round_number,
    startedAt: s.started_at,
    lastStudiedAt: s.last_studied_at,
    completedAt: s.completed_at,
  });

  const inProgressSessions = allSessions
    .filter((s) => s.status === "in_progress")
    .map(mapSession);
  const completedSessions = allSessions
    .filter((s) => s.status === "completed")
    .slice(0, 20)
    .map(mapSession);

  // Build pool unit summaries
  const unitMap = new Map<string, { id: string; title: string; count: number }>();
  for (const w of poolWords ?? []) {
    if (!w.unit_id) continue;
    const title = extractUnitTitle(w.units) ?? "Genel";
    const existing = unitMap.get(w.unit_id);
    if (existing) {
      existing.count += 1;
    } else {
      unitMap.set(w.unit_id, { id: w.unit_id, title, count: 1 });
    }
  }

  const progress = progressRows ?? [];
  const todayIso = todayStart.toISOString();
  const todayRows = progress.filter((p) => p.last_studied_at >= todayIso);
  const completedDecksSet = new Set(
    allSessions
      .filter((s) => s.status === "completed" && s.deck_id)
      .map((s) => s.deck_id as string)
  );

  const stats: StudentFlashcardStats = {
    todayStudied: todayRows.length,
    todayKnown: todayRows.filter((p) => p.status === "known").length,
    totalKnownWords: progress.filter((p) => p.status === "known").length,
    totalReviewWords: progress.filter((p) => p.status === "review").length,
    completedDecksCount: completedDecksSet.size,
    totalSessionsCount: allSessions.length,
    dailyGoal: Number(studentRow?.daily_word_goal ?? 5),
  };

  return NextResponse.json({
    assignedDecks,
    poolSummary: {
      totalWords: (poolWords ?? []).length,
      units: Array.from(unitMap.values()).sort((a, b) =>
        a.title.localeCompare(b.title, "tr")
      ),
    },
    notebookSummary: {
      totalWords: notebookCount ?? 0,
    },
    inProgressSessions,
    completedSessions,
    stats,
  });
}
