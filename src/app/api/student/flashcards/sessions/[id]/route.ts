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
    pendingAnswers?: Array<{
      result: "known" | "review";
      flashcardId?: string | null;
      wordId?: string | null;
      english: string;
      turkish?: string;
    }>;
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

  // Record per-word progress in flashcard_progress + daily_progress (single or batched at round end/exit)
  const batchAnswers: Array<{
    result: "known" | "review";
    flashcardId?: string | null;
    wordId?: string | null;
    english: string;
    turkish?: string;
  }> = [];

  if (Array.isArray(body.pendingAnswers) && body.pendingAnswers.length > 0) {
    for (const entry of body.pendingAnswers) {
      if (
        entry &&
        entry.english?.trim() &&
        (entry.result === "known" || entry.result === "review")
      ) {
        batchAnswers.push(entry);
      }
    }
  } else if (
    body.action === "answer" &&
    body.english &&
    (body.result === "known" || body.result === "review")
  ) {
    batchAnswers.push({
      result: body.result,
      flashcardId: body.flashcardId ?? null,
      wordId: body.wordId ?? null,
      english: body.english,
      turkish: body.turkish,
    });
  }

  if (batchAnswers.length > 0) {
    // Aggregate by normalized word_key so a single round writes at most 1 row per word
    const aggMap = new Map<
      string,
      {
        wordKey: string;
        english: string;
        turkish: string;
        flashcardId: string | null;
        wordId: string | null;
        knownInc: number;
        reviewInc: number;
        attemptsInc: number;
        lastResult: "known" | "review";
      }
    >();

    for (const entry of batchAnswers) {
      const wordKey = normalizeWordKey(entry.english);
      if (!wordKey) continue;
      const prev = aggMap.get(wordKey);
      const knownInc = entry.result === "known" ? 1 : 0;
      const reviewInc = entry.result === "review" ? 1 : 0;
      if (prev) {
        prev.knownInc += knownInc;
        prev.reviewInc += reviewInc;
        prev.attemptsInc += 1;
        prev.lastResult = entry.result;
        if (!prev.turkish && entry.turkish?.trim()) prev.turkish = entry.turkish.trim();
        if (!prev.flashcardId && entry.flashcardId) prev.flashcardId = entry.flashcardId;
        if (!prev.wordId && entry.wordId) prev.wordId = entry.wordId;
      } else {
        aggMap.set(wordKey, {
          wordKey,
          english: entry.english.trim(),
          turkish: entry.turkish?.trim() ?? "",
          flashcardId: entry.flashcardId ?? null,
          wordId: entry.wordId ?? null,
          knownInc,
          reviewInc,
          attemptsInc: 1,
          lastResult: entry.result,
        });
      }
    }

    const wordKeys = Array.from(aggMap.keys());
    if (wordKeys.length > 0) {
      const { data: existingProgRows } = await admin
        .from("flashcard_progress")
        .select("id, word_key, known_count, review_count, attempts_count")
        .eq("student_id", session.studentId)
        .in("word_key", wordKeys);

      const existingByKey = new Map(
        (existingProgRows ?? []).map((p) => [p.word_key, p])
      );

      const toInsert: Array<Record<string, unknown>> = [];
      const toUpdate: Array<{ id: string; payload: Record<string, unknown> }> = [];

      for (const agg of aggMap.values()) {
        const prev = existingByKey.get(agg.wordKey);
        if (prev) {
          toUpdate.push({
            id: prev.id,
            payload: {
              deck_id: existing.deck_id,
              flashcard_id: agg.flashcardId,
              word_id: agg.wordId,
              english: agg.english,
              turkish: agg.turkish,
              status: agg.lastResult,
              known_count: prev.known_count + agg.knownInc,
              review_count: prev.review_count + agg.reviewInc,
              attempts_count: prev.attempts_count + agg.attemptsInc,
              last_result: agg.lastResult,
              last_studied_at: nowIso,
            },
          });
        } else {
          toInsert.push({
            school_id: session.schoolId,
            student_id: session.studentId,
            deck_id: existing.deck_id,
            flashcard_id: agg.flashcardId,
            word_id: agg.wordId,
            word_key: agg.wordKey,
            english: agg.english,
            turkish: agg.turkish,
            status: agg.lastResult,
            known_count: agg.knownInc,
            review_count: agg.reviewInc,
            attempts_count: agg.attemptsInc,
            last_result: agg.lastResult,
            last_studied_at: nowIso,
          });
        }
      }

      if (toInsert.length > 0) {
        await admin.from("flashcard_progress").insert(toInsert);
      }
      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((item) =>
            admin
              .from("flashcard_progress")
              .update(item.payload)
              .eq("id", item.id)
          )
        );
      }

      // Update daily_progress once with total studied count
      const today = nowIso.slice(0, 10);
      const { data: daily } = await admin
        .from("daily_progress")
        .select("id, words_practiced")
        .eq("student_id", session.studentId)
        .eq("progress_date", today)
        .maybeSingle();

      if (daily) {
        const nextCount = Number(daily.words_practiced ?? 0) + batchAnswers.length;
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
          words_practiced: batchAnswers.length,
          goal_completed: batchAnswers.length >= 5,
        });
      }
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
