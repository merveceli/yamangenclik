import type { SupabaseClient } from "@supabase/supabase-js";
import type { FlashcardItem } from "@/lib/flashcards/types";
import { extractUnitTitle, normalizeWordKey } from "@/lib/flashcards/types";

export interface AssignmentRowLike {
  id: string;
  target_type: string;
  target_class_ids: string[] | null;
  target_student_ids: string[] | null;
  starts_at: string;
  is_active: boolean;
}

export function isStudentTargetedByAssignment(
  assignment: AssignmentRowLike,
  studentId: string,
  classId: string
): boolean {
  if (!assignment.is_active) return false;
  const startsAtMs = Date.parse(assignment.starts_at);
  if (Number.isFinite(startsAtMs) && startsAtMs > Date.now()) {
    return false;
  }

  if (assignment.target_type === "both_classes") return true;

  const classIds = assignment.target_class_ids ?? [];
  const studentIds = assignment.target_student_ids ?? [];

  if (assignment.target_type === "student") {
    return studentIds.includes(studentId);
  }

  // 'class' or mixed
  return classIds.includes(classId) || studentIds.includes(studentId);
}

export async function loadCardsForDeck(
  admin: SupabaseClient,
  deckId: string,
  unitTitleFallback?: string | null
): Promise<FlashcardItem[]> {
  const { data, error } = await admin
    .from("flashcards")
    .select(
      "id, word_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, order_index, words(id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, units(title))"
    )
    .eq("deck_id", deckId)
    .order("order_index", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => {
    const wordRel = Array.isArray(row.words) ? row.words[0] : row.words;
    const english = (row.english || wordRel?.english || "").trim();
    const turkish = (row.turkish || wordRel?.turkish || "").trim();
    const unitTitle =
      extractUnitTitle(wordRel?.units) ?? unitTitleFallback ?? null;

    return {
      key: `${row.id}`,
      id: row.id,
      wordId: row.word_id ?? wordRel?.id ?? null,
      english,
      turkish,
      phonetic: row.phonetic ?? wordRel?.phonetic ?? null,
      exampleSentence: row.example_sentence ?? wordRel?.example_sentence ?? null,
      exampleSentenceTr:
        row.example_sentence_tr ?? wordRel?.example_sentence_tr ?? null,
      imageUrl: row.image_url ?? wordRel?.image_url ?? null,
      audioUrl: row.audio_url ?? wordRel?.audio_url ?? null,
      unitTitle,
    };
  });
}

export async function loadCardsForPool(
  admin: SupabaseClient,
  schoolId: string,
  unitId?: string | null
): Promise<FlashcardItem[]> {
  let query = admin
    .from("words")
    .select(
      "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, units(title)"
    )
    .eq("school_id", schoolId)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (unitId) {
    query = query.eq("unit_id", unitId);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []).map((row) => ({
    key: `word:${row.id}`,
    id: null,
    wordId: row.id,
    english: row.english,
    turkish: row.turkish,
    phonetic: row.phonetic,
    exampleSentence: row.example_sentence,
    exampleSentenceTr: row.example_sentence_tr,
    imageUrl: row.image_url,
    audioUrl: row.audio_url,
    unitTitle: extractUnitTitle(row.units),
  }));
}

export async function loadCardsForNotebook(
  admin: SupabaseClient,
  schoolId: string,
  studentId: string
): Promise<FlashcardItem[]> {
  const { data: notebookRows, error } = await admin
    .from("student_vocabulary_notebook")
    .select("id, word, meaning, unit, example, created_at")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  if (!notebookRows || notebookRows.length === 0) return [];

  // Enrich with phonetic/example_tr/image/audio from shared words pool when matching
  const { data: poolWords } = await admin
    .from("words")
    .select(
      "id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url"
    )
    .eq("school_id", schoolId)
    .eq("status", "approved");

  const poolByKey = new Map(
    (poolWords ?? []).map((w) => [normalizeWordKey(w.english), w])
  );

  return notebookRows.map((row) => {
    const matched = poolByKey.get(normalizeWordKey(row.word));
    return {
      key: `nb:${row.id}`,
      id: null,
      wordId: matched?.id ?? null,
      english: row.word,
      turkish: row.meaning || matched?.turkish || "",
      phonetic: matched?.phonetic ?? null,
      exampleSentence: row.example || matched?.example_sentence || null,
      exampleSentenceTr: matched?.example_sentence_tr ?? null,
      imageUrl: matched?.image_url ?? null,
      audioUrl: matched?.audio_url ?? null,
      unitTitle: row.unit ?? "Kelime Defterim",
    };
  });
}

export function extractStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}
