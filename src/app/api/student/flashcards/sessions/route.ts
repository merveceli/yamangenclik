import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  extractUnitTitle,
  type FlashcardItem,
  type FlashcardSourceType,
} from "@/lib/flashcards/types";
import {
  extractStringArray,
  isStudentTargetedByAssignment,
  loadCardsForDeck,
  loadCardsForNotebook,
  loadCardsForPool,
} from "@/lib/flashcards/server";

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    sourceType?: FlashcardSourceType;
    deckId?: string | null;
    assignmentId?: string | null;
    unitId?: string | null;
    forceNew?: boolean;
    onlyKeys?: string[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const sourceType = body.sourceType;
  if (
    sourceType !== "deck" &&
    sourceType !== "pool" &&
    sourceType !== "notebook"
  ) {
    return NextResponse.json(
      { error: "Geçersiz çalışma kaynağı." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  let cards: FlashcardItem[] = [];
  let deckTitle = "";
  let deckId: string | null = null;
  let assignmentId: string | null = null;

  try {
    if (sourceType === "deck") {
      if (!body.deckId) {
        return NextResponse.json(
          { error: "Deste ID gerekli." },
          { status: 400 }
        );
      }

      // Verify student is authorized for this deck via an active assignment
      const { data: assignments } = await admin
        .from("flashcard_assignments")
        .select(
          "id, deck_id, target_type, target_class_ids, target_student_ids, starts_at, is_active, flashcard_decks(id, title, topic_label, is_archived, units(title))"
        )
        .eq("school_id", session.schoolId)
        .eq("deck_id", body.deckId)
        .eq("is_active", true);

      const allowedAssignment = (assignments ?? []).find((a) =>
        isStudentTargetedByAssignment(a, session.studentId, session.classId)
      );

      if (!allowedAssignment) {
        return NextResponse.json(
          { error: "Bu desteye erişim yetkiniz bulunmuyor." },
          { status: 403 }
        );
      }

      const deck = Array.isArray(allowedAssignment.flashcard_decks)
        ? allowedAssignment.flashcard_decks[0]
        : allowedAssignment.flashcard_decks;

      if (!deck || deck.is_archived) {
        return NextResponse.json(
          { error: "Bu deste arşivlenmiş veya bulunamadı." },
          { status: 404 }
        );
      }

      deckId = deck.id;
      assignmentId = allowedAssignment.id;
      deckTitle = deck.title;
      const unitTitle = extractUnitTitle(deck.units) ?? deck.topic_label ?? null;
      cards = await loadCardsForDeck(admin, deck.id, unitTitle);
    } else if (sourceType === "pool") {
      cards = await loadCardsForPool(admin, session.schoolId, body.unitId ?? null);
      if (body.unitId && cards.length > 0 && cards[0].unitTitle) {
        deckTitle = `Ortak Havuz · ${cards[0].unitTitle}`;
      } else {
        deckTitle = "Ortak Kelime Havuzu";
      }
    } else {
      cards = await loadCardsForNotebook(
        admin,
        session.schoolId,
        session.studentId
      );
      deckTitle = "Kişisel Kelime Defterim";
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kartlar yüklenemedi." },
      { status: 500 }
    );
  }

  if (cards.length === 0) {
    return NextResponse.json(
      { error: "Bu çalışmada henüz kart bulunmuyor." },
      { status: 404 }
    );
  }

  // Resume existing in_progress session if not forcing a fresh session
  if (!body.forceNew && !body.onlyKeys?.length) {
    let existingQuery = admin
      .from("flashcard_sessions")
      .select("*")
      .eq("student_id", session.studentId)
      .eq("source_type", sourceType)
      .eq("status", "in_progress")
      .order("last_studied_at", { ascending: false })
      .limit(1);

    if (sourceType === "deck" && deckId) {
      existingQuery = existingQuery.eq("deck_id", deckId);
    } else if (sourceType === "pool") {
      existingQuery = existingQuery.eq("deck_title", deckTitle);
    }

    const { data: existing } = await existingQuery.maybeSingle();
    if (existing) {
      const cardKeys = extractStringArray(existing.card_keys_json);
      const cardByKey = new Map(cards.map((c) => [c.key, c]));
      const orderedCards =
        cardKeys.length > 0
          ? cardKeys
              .map((k) => cardByKey.get(k))
              .filter((c): c is FlashcardItem => Boolean(c))
          : cards;

      if (orderedCards.length > 0) {
        return NextResponse.json({
          resumed: true,
          session: {
            id: existing.id,
            sourceType: existing.source_type,
            deckId: existing.deck_id,
            assignmentId: existing.assignment_id,
            deckTitle: existing.deck_title,
            status: existing.status,
            totalCards: orderedCards.length,
            knownCount: existing.known_count,
            reviewCount: existing.review_count,
            accuracyPct: existing.accuracy_pct,
            currentIndex: Math.min(existing.current_index, orderedCards.length - 1),
            roundNumber: existing.round_number,
            knownKeys: extractStringArray(existing.known_keys_json),
            reviewKeys: extractStringArray(existing.review_keys_json),
          },
          cards: orderedCards,
        });
      }
    }
  }

  // Optional subset (e.g. practice only review cards)
  if (body.onlyKeys?.length) {
    const keySet = new Set(body.onlyKeys);
    const filtered = cards.filter((c) => keySet.has(c.key));
    if (filtered.length > 0) {
      cards = filtered;
    }
  }

  const cardKeys = cards.map((c) => c.key);
  const { data: inserted, error: insertErr } = await admin
    .from("flashcard_sessions")
    .insert({
      school_id: session.schoolId,
      student_id: session.studentId,
      source_type: sourceType,
      deck_id: deckId,
      assignment_id: assignmentId,
      deck_title: deckTitle,
      status: "in_progress",
      total_cards: cards.length,
      known_count: 0,
      review_count: 0,
      accuracy_pct: 0,
      current_index: 0,
      round_number: 1,
      card_keys_json: cardKeys,
      known_keys_json: [],
      review_keys_json: [],
    })
    .select("*")
    .single();

  if (insertErr || !inserted) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Oturum başlatılamadı." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      resumed: false,
      session: {
        id: inserted.id,
        sourceType: inserted.source_type,
        deckId: inserted.deck_id,
        assignmentId: inserted.assignment_id,
        deckTitle: inserted.deck_title,
        status: inserted.status,
        totalCards: inserted.total_cards,
        knownCount: 0,
        reviewCount: 0,
        accuracyPct: 0,
        currentIndex: 0,
        roundNumber: 1,
        knownKeys: [],
        reviewKeys: [],
      },
      cards,
    },
    { status: 201 }
  );
}
