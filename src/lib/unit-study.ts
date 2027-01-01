export type QuizDirection = "both" | "en_to_tr" | "tr_to_en";

export interface StudyWordRow {
  id: string;
  unit_id: string | null;
  subsection_id: string | null;
  english: string;
  turkish: string;
  phonetic?: string | null;
  example_sentence?: string | null;
  example_sentence_tr?: string | null;
  difficulty?: number | null;
}

export interface StudyQuizQuestion {
  id: string;
  wordId: string;
  direction: "en_to_tr" | "tr_to_en";
  prompt: string;
  correctAnswer: string;
  options: string[];
  unitId?: string | null;
  subsectionId?: string | null;
}

export const KARMA_QUIZ_PREFIX = "[KARMA_QUIZ]";

export interface KarmaQuizMeta {
  unitIds: string[];
  subsectionIds: string[];
  direction: QuizDirection;
  sourceSummary: string;
}

export function serializeKarmaQuizDescription(
  meta: KarmaQuizMeta,
  notes?: string
): string {
  const cleanNotes = notes?.trim() || "";
  return `${KARMA_QUIZ_PREFIX}${JSON.stringify({ ...meta, notes: cleanNotes })}`;
}

export function isKarmaQuizDescription(desc?: string | null): boolean {
  return Boolean(desc && desc.startsWith(KARMA_QUIZ_PREFIX));
}

export function parseKarmaQuizDescription(
  desc?: string | null
): (KarmaQuizMeta & { notes?: string }) | null {
  if (!isKarmaQuizDescription(desc)) return null;
  try {
    const raw = (desc ?? "").slice(KARMA_QUIZ_PREFIX.length);
    const parsed = JSON.parse(raw) as Partial<KarmaQuizMeta & { notes?: string }>;
    return {
      unitIds: Array.isArray(parsed.unitIds) ? parsed.unitIds : [],
      subsectionIds: Array.isArray(parsed.subsectionIds)
        ? parsed.subsectionIds
        : [],
      direction:
        parsed.direction === "en_to_tr" || parsed.direction === "tr_to_en"
          ? parsed.direction
          : "both",
      sourceSummary: String(parsed.sourceSummary ?? ""),
      notes: typeof parsed.notes === "string" ? parsed.notes : "",
    };
  } catch {
    return null;
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeEnglishKey(value: string): string {
  return value.trim().toLocaleLowerCase("en-US").replace(/\s+/g, " ");
}

/**
 * Generates quiz questions STRICTLY from the provided words list.
 * No external words are ever mixed in, guaranteeing subsection isolation.
 */
export function buildIsolatedQuizQuestions(params: {
  words: StudyWordRow[];
  direction?: QuizDirection;
  questionCount?: number;
}): StudyQuizQuestion[] {
  const { words, direction = "both" } = params;
  if (words.length === 0) return [];

  // Deduplicate by normalized english key inside this pool
  const uniqueMap = new Map<string, StudyWordRow>();
  for (const w of shuffleArray(words)) {
    const en = w.english?.trim();
    const tr = w.turkish?.trim();
    if (!en || !tr) continue;
    const key = normalizeEnglishKey(en);
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, { ...w, english: en, turkish: tr });
    }
  }

  const uniquePool = Array.from(uniqueMap.values());
  const limit =
    params.questionCount && params.questionCount > 0
      ? Math.min(uniquePool.length, params.questionCount)
      : uniquePool.length;
  const targets = shuffleArray(uniquePool).slice(0, limit);

  return targets.map((target, idx) => {
    const qDir: "en_to_tr" | "tr_to_en" =
      direction === "en_to_tr"
        ? "en_to_tr"
        : direction === "tr_to_en"
          ? "tr_to_en"
          : idx % 2 === 0
            ? "en_to_tr"
            : "tr_to_en";

    const prompt = qDir === "en_to_tr" ? target.english : target.turkish;
    const correctAnswer = qDir === "en_to_tr" ? target.turkish : target.english;

    const seenOptions = new Set<string>([
      correctAnswer.toLocaleLowerCase("tr-TR"),
    ]);
    const distractorCandidates = shuffleArray(
      uniquePool.filter((w) => w.id !== target.id)
    );
    const distractors: string[] = [];
    for (const cand of distractorCandidates) {
      const value = qDir === "en_to_tr" ? cand.turkish : cand.english;
      const key = value.toLocaleLowerCase("tr-TR");
      if (!value || seenOptions.has(key)) continue;
      seenOptions.add(key);
      distractors.push(value);
      if (distractors.length >= 3) break;
    }

    return {
      id: `q_${target.id}_${qDir}`,
      wordId: target.id,
      direction: qDir,
      prompt,
      correctAnswer,
      options: shuffleArray([correctAnswer, ...distractors]),
      unitId: target.unit_id,
      subsectionId: target.subsection_id,
    };
  });
}

/**
 * Selects up to `targetCount` words with balanced round-robin distribution
 * across the given unit buckets, with zero duplicate words.
 */
export function selectBalancedMixedWords(
  words: StudyWordRow[],
  targetCount: number
): StudyWordRow[] {
  const deduped = new Map<string, StudyWordRow>();
  for (const w of words) {
    const en = w.english?.trim();
    const tr = w.turkish?.trim();
    if (!en || !tr) continue;
    const key = normalizeEnglishKey(en);
    if (!deduped.has(key)) {
      deduped.set(key, { ...w, english: en, turkish: tr });
    }
  }

  // Group by unit_id (fallback "none")
  const buckets = new Map<string, StudyWordRow[]>();
  for (const w of shuffleArray(Array.from(deduped.values()))) {
    const bucketKey = w.unit_id ?? "none";
    const list = buckets.get(bucketKey) ?? [];
    list.push(w);
    buckets.set(bucketKey, list);
  }

  const bucketKeys = shuffleArray(Array.from(buckets.keys()));
  const selected: StudyWordRow[] = [];
  const cursor = new Map<string, number>();

  while (selected.length < targetCount) {
    let pickedAny = false;
    for (const key of bucketKeys) {
      if (selected.length >= targetCount) break;
      const list = buckets.get(key) ?? [];
      const idx = cursor.get(key) ?? 0;
      if (idx < list.length) {
        selected.push(list[idx]);
        cursor.set(key, idx + 1);
        pickedAny = true;
      }
    }
    if (!pickedAny) break;
  }

  return shuffleArray(selected);
}

export function suggestSubsectionCode(
  unitOrderIndex: number,
  existingCodes: string[],
  slotIndex: number
): string {
  const letter = String.fromCharCode(64 + Math.max(1, Math.min(5, slotIndex)));
  const unitNum = unitOrderIndex > 0 ? unitOrderIndex : 1;
  const candidate = `${unitNum}${letter}`;
  if (!existingCodes.some((c) => c.toUpperCase() === candidate.toUpperCase())) {
    return candidate;
  }
  return letter;
}
