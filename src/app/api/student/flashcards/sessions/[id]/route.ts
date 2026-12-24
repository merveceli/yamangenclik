import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  calculateAccuracyPct,
  normalizeWordKey,
  type FlashcardItem,
} from "@/lib/flashcards/types";
import {
  extractStringArray,
  loadCardsForDeck,
  loadCardsForNotebook,
  loadCardsForPool,
} from "@/lib/flashcards/server";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdminClient();

  const { data: row, error } = await admin
    .from("flashcard_sessions")
    .select("*")
    .eq("id", id)
    .eq("student_id", session.studentId)
    .maybeSingle();

  if (error || !row) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 404 });
  }

  let allCards: FlashcardItem[] = [];
  if (row.source_type === "deck" && row.deck_id) {
    allCards = await loadCardsForDeck(admin, row.deck_id);
  } else if (row.source_type === "pool") {
    allCards = await loadCardsForPool(admin, session.schoolId);
  } else {
    allCards = await loadCardsForNotebook(
      admin,
      session.schoolId,
      session.studentId
    );
  }

  const cardKeys = extractStringArray(row.card_keys_json);
  const byKey = new Map(allCards.map((c) => [c.key, c]));
  const orderedCards =
    cardKeys.length > 0
      ? cardKeys
          .map((k) => byKey.get(k))
          .filter((c): c is FlashcardItem => Boolean(c))
      : allCards;

  return NextResponse.json({
    session: {
      id: row.id,
      sourceType: row.source_type,
      deckId: row.deck_id,
      assignmentId: row.assignment_id,
      deckTitle: row.deck_title,
      status: row.status,
      totalCards: orderedCards.length || row.total_cards,
      knownCount: row.known_count,
      reviewCount: row.review_count,
      accuracyPct: row.accuracy_pct,
      currentIndex:
        orderedCards.length > 0
          ? Math.min(row.current_index, orderedCards.length - 1)
          : 0,
      roundNumber: row.round_number,
      knownKeys: extractStringArray(row.known_keys_json),
      reviewKeys: extractStringArray(row.review_keys_json),
      completedAt: row.completed_at,
    },
    cards: orderedCards,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const { id } = await context.params;

  let body: {
    action?: "answer" | "start_review_round" | "complete" | "save_position";
    cardKey?: string;
    result?: "known" | "review";
    flashcardId?: string | null;
    wordId?: string | null;
    english?: string;
    turkish?: string;
    currentIndex?: number;
    knownKeys?: string[];
    reviewKeys?: string[];
    cardKeys?: string[];
    roundNumber?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: existing, error: fetchErr } = await admin
    .from("flashcard_sessions")
    .select("*")
    .eq("id", id)
    .eq("student_id", session.studentId)
    .maybeSingle();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const existingCardKeys = extractStringArray(existing.card_keys_json);
  const nextKnownKeys = body.knownKeys ?? extractStringArray(existing.known_keys_json);
  const nextReviewKeys = body.reviewKeys ?? extractStringArray(existing.review_keys_json);
  const totalCards = existing.total_cards || existingCardKeys.length;

  // Record per-word progress in flashcard_progress + daily_progress
  if (
    body.action === "answer" &&
    body.english &&
    (body.result === "known" || body.result === "review")
  ) {
    const wordKey = normalizeWordKey(body.english);

    const { data: prevProgress } = await admin
      .from("flashcard_progress")
      .select("id, known_count, review_count, attempts_count")
      .eq("student_id", session.studentId)
      .eq("word_key", wordKey)
      .maybeSingle();

    const knownInc = body.result === "known" ? 1 : 0;
    const reviewInc = body.result === "review" ? 1 : 0;

    if (prevProgress) {
      await admin
        .from("flashcard_progress")
        .update({
          deck_id: existing.deck_id,
          flashcard_id: body.flashcardId ?? null,
          word_id: body.wordId ?? null,
          english: body.english.trim(),
          turkish: body.turkish?.trim() ?? "",
          status: body.result,
          known_count: prevProgress.known_count + knownInc,
          review_count: prevProgress.review_count + reviewInc,
          attempts_count: prevProgress.attempts_count + 1,
          last_result: body.result,
          last_studied_at: nowIso,
        })
        .eq("id", prevProgress.id);
    } else {
      await admin.from("flashcard_progress").insert({
        school_id: session.schoolId,
        student_id: session.studentId,
        deck_id: existing.deck_id,
        flashcard_id: body.flashcardId ?? null,
        word_id: body.wordId ?? null,
        word_key: wordKey,
        english: body.english.trim(),
        turkish: body.turkish?.trim() ?? "",
        status: body.result,
        known_count: knownInc,
        review_count: reviewInc,
        attempts_count: 1,
        last_result: body.result,
        last_studied_at: nowIso,
      });
    }

    // Also update daily_progress table so Student Home daily goal reflects study activity
    const today = nowIso.slice(0, 10);
    const { data: daily } = await admin
      .from("daily_progress")
      .select("id, words_practiced")
      .eq("student_id", session.studentId)
      .eq("progress_date", today)
      .maybeSingle();

    if (daily) {
      const nextCount = Number(daily.words_practiced ?? 0) + 1;
      await admin
        .from("daily_progress")
        .update({
          words_practiced: nextCount,
          goal_completed: nextCount >= 5,
        })
        .eq("id", daily.id);
    } else {
      await admin.from("daily_progress").insert({
        student_id: session.studentId,
        progress_date: today,
        words_practiced: 1,
        goal_completed: false,
      });
    }
  }

  const isCompleted = body.action === "complete";
  const knownCount = nextKnownKeys.length;
  const reviewCount = nextReviewKeys.length;
  const denominator = Math.max(totalCards, knownCount + reviewCount, 1);
  const accuracyPct = calculateAccuracyPct(knownCount, denominator);

  const updates: Record<string, unknown> = {
    known_keys_json: nextKnownKeys,
    review_keys_json: nextReviewKeys,
    known_count: knownCount,
    review_count: reviewCount,
    accuracy_pct: accuracyPct,
    last_studied_at: nowIso,
  };

  if (typeof body.currentIndex === "number" && body.currentIndex >= 0) {
    updates.current_index = body.currentIndex;
  }

  if (body.action === "start_review_round") {
    updates.status = "in_progress";
    updates.current_index = 0;
    updates.round_number =
      typeof body.roundNumber === "number"
        ? body.roundNumber
        : existing.round_number + 1;
    if (body.cardKeys?.length) {
      updates.card_keys_json = body.cardKeys;
    }
  }

  if (isCompleted) {
    updates.status = "completed";
    updates.completed_at = nowIso;
    updates.accuracy_pct = calculateAccuracyPct(
      knownCount,
      Math.max(totalCards, 1)
    );
  }

  const { data: updated, error: updateErr } = await admin
    .from("flashcard_sessions")
    .update(updates)
    .eq("id", id)
    .eq("student_id", session.studentId)
    .select("*")
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    session: {
      id: updated.id,
      status: updated.status,
      totalCards: updated.total_cards,
      knownCount: updated.known_count,
      reviewCount: updated.review_count,
      accuracyPct: updated.accuracy_pct,
      currentIndex: updated.current_index,
      roundNumber: updated.round_number,
      knownKeys: extractStringArray(updated.known_keys_json),
      reviewKeys: extractStringArray(updated.review_keys_json),
      completedAt: updated.completed_at,
    },
  });
}
