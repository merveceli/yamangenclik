import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface AnswerInput {
  wordId: string;
  isCorrect: boolean;
  responseTimeMs?: number;
}

const REVIEW_INTERVAL_HOURS = [1, 6, 24, 72, 168, 336];

const ALLOWED_DB_GAME_MODES = new Set([
  "listen_find",
  "word_hunt",
  "quick_fill",
  "matching",
  "letter_order",
  "quiz_marathon",
  "word_test",
]);

const ARCADE_TO_DB_GAME_MODE: Record<string, string> = {
  "balon-patlat": "quick_fill",
  "kostebek-yakala": "quick_fill",
  "labirent-avcisi": "word_hunt",
  "ucak-yolculugu": "listen_find",
  "hafiza-kartlari": "matching",
  "bosluk-doldurma": "quiz_marathon",
};

function normalizeDbGameMode(raw?: string): string {
  const mode = (raw ?? "word_hunt").trim();
  if (ALLOWED_DB_GAME_MODES.has(mode)) return mode;
  return ARCADE_TO_DB_GAME_MODE[mode] ?? "quick_fill";
}

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    gameMode?: string;
    durationSec?: number;
    answers?: AnswerInput[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const gameMode = normalizeDbGameMode(body.gameMode);
  const answers = Array.isArray(body.answers) ? body.answers : [];
  if (answers.length === 0) {
    return NextResponse.json(
      { error: "En az 1 cevap gönderilmelidir." },
      { status: 400 }
    );
  }
  if (
    answers.some(
      (answer) =>
        !answer ||
        typeof answer.wordId !== "string" ||
        typeof answer.isCorrect !== "boolean"
    )
  ) {
    return NextResponse.json(
      { error: "Cevap bilgisi geçersiz." },
      { status: 400 }
    );
  }

  const correctCount = answers.filter((a) => a.isCorrect).length;
  const wrongCount = answers.length - correctCount;
  const score = correctCount * 10;
  const starsEarned = Math.max(1, Math.floor(correctCount / 2));

  const admin = createSupabaseAdminClient();
  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  const candidateWordIds = [
    ...new Set(
      answers
        .map((answer) => answer.wordId)
        .filter((wordId) => uuidPattern.test(wordId))
    ),
  ];
  let persistedWordIds = new Set<string>();

  if (candidateWordIds.length > 0) {
    const { data: knownWords, error: wordsError } = await admin
      .from("words")
      .select("id")
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .in("id", candidateWordIds);

    if (wordsError) {
      return NextResponse.json(
        { error: "Oyun kelimeleri doğrulanamadı." },
        { status: 500 }
      );
    }
    persistedWordIds = new Set((knownWords ?? []).map((word) => word.id));
  }

  // 1. Insert game_session
  const { data: gameSession, error: sessErr } = await admin
    .from("game_sessions")
    .insert({
      student_id: session.studentId,
      game_mode: gameMode,
      score,
      correct_count: correctCount,
      wrong_count: wrongCount,
      duration_sec: Math.max(0, Math.round(body.durationSec ?? 0)),
    })
    .select("id")
    .single();

  if (sessErr || !gameSession) {
    return NextResponse.json(
      { error: sessErr?.message ?? "Oyun kaydedilemedi." },
      { status: 500 }
    );
  }

  // 2. Insert game_answers
  const persistedAnswers = answers.filter((answer) =>
    persistedWordIds.has(answer.wordId)
  );
  if (persistedAnswers.length > 0) {
    const { error: answersError } = await admin.from("game_answers").insert(
      persistedAnswers.map((a) => ({
        session_id: gameSession.id,
        student_id: session.studentId,
        word_id: a.wordId,
        is_correct: a.isCorrect,
        response_time_ms: a.responseTimeMs ?? null,
      }))
    );
    if (answersError) {
      return NextResponse.json(
        { error: "Oyun cevapları kaydedilemedi." },
        { status: 500 }
      );
    }
  }

  // 3. Update student_word_progress (Spaced Repetition)
  const wordIds = [...persistedWordIds];
  if (wordIds.length > 0) {
    const { data: existingProgress, error: progressError } = await admin
      .from("student_word_progress")
      .select("*")
      .eq("student_id", session.studentId)
      .in("word_id", wordIds);
    if (progressError) {
      return NextResponse.json(
        { error: "Kelime ilerlemesi alınamadı." },
        { status: 500 }
      );
    }

    const progMap = new Map(
      (existingProgress ?? []).map((p) => [p.word_id, p])
    );
    const nowIso = new Date().toISOString();
    const upserts = wordIds.map((wordId) => {
      const wordAnswers = persistedAnswers.filter(
        (answer) => answer.wordId === wordId
      );
      const anyWrong = wordAnswers.some((answer) => !answer.isCorrect);
      const addCorrect = wordAnswers.filter((answer) => answer.isCorrect).length;
      const addWrong = wordAnswers.filter((answer) => !answer.isCorrect).length;
      const prev = progMap.get(wordId);
      const prevMastery = prev?.mastery_level ?? 0;
      const nextMastery = anyWrong
        ? Math.max(0, prevMastery - 1)
        : Math.min(5, prevMastery + 1);
      const nextConsecutive = anyWrong
        ? 0
        : (prev?.consecutive_correct ?? 0) + 1;
      const hours = REVIEW_INTERVAL_HOURS[nextMastery] ?? 24;
      const nextReviewAt = new Date(
        Date.now() + hours * 60 * 60 * 1000
      ).toISOString();

      return {
        student_id: session.studentId,
        word_id: wordId,
        mastery_level: nextMastery,
        correct_count: (prev?.correct_count ?? 0) + addCorrect,
        wrong_count: (prev?.wrong_count ?? 0) + addWrong,
        consecutive_correct: nextConsecutive,
        next_review_at: nextReviewAt,
        needs_review: anyWrong,
        first_learned_at: prev?.first_learned_at ?? nowIso,
        last_practiced_at: nowIso,
      };
    });

    const { error: progressSaveError } = await admin
      .from("student_word_progress")
      .upsert(upserts, { onConflict: "student_id,word_id" });
    if (progressSaveError) {
      return NextResponse.json(
        { error: "Kelime ilerlemesi kaydedilemedi." },
        { status: 500 }
      );
    }
  }

  // 4. Update student points, stars, mascot XP/level
  const { data: student } = await admin
    .from("students")
    .select("total_points, stars, mascot_xp, mascot_level, daily_word_goal")
    .eq("id", session.studentId)
    .single();

  if (student) {
    const newXp = student.mascot_xp + score;
    const newLevel = Math.max(1, Math.floor(newXp / 100) + 1);
    const { error: studentUpdateError } = await admin
      .from("students")
      .update({
        total_points: student.total_points + score,
        stars: student.stars + starsEarned,
        mascot_xp: newXp,
        mascot_level: newLevel,
      })
      .eq("id", session.studentId);
    if (studentUpdateError) {
      return NextResponse.json(
        { error: "Puanların kaydedilemedi." },
        { status: 500 }
      );
    }

    // 5. Update daily_progress
    const today = new Date().toISOString().slice(0, 10);
    const { data: daily } = await admin
      .from("daily_progress")
      .select("words_practiced")
      .eq("student_id", session.studentId)
      .eq("progress_date", today)
      .maybeSingle();

    const uniqueAnsweredIds = new Set(answers.map((answer) => answer.wordId));
    const newPracticed =
      (daily?.words_practiced ?? 0) + uniqueAnsweredIds.size;
    const { error: dailyProgressError } = await admin
      .from("daily_progress")
      .upsert(
        {
          student_id: session.studentId,
          progress_date: today,
          words_practiced: newPracticed,
          goal_completed: newPracticed >= student.daily_word_goal,
        },
        { onConflict: "student_id,progress_date" }
      );
    if (dailyProgressError) {
      return NextResponse.json(
        { error: "Günlük çalışma ilerlemesi kaydedilemedi." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    score,
    starsEarned,
    correctCount,
    wrongCount,
  });
}
