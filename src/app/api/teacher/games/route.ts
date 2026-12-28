import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getOtherUnitLessonDistractors,
  parseArcadePackRow,
  serializeArcadePack,
  type ArcadeGameTargetSlug,
  type ArcadePackPayload,
} from "@/lib/games/arcade-packs";
import {
  getArcadePackItemCount,
  normalizeGameOptions,
  resolveModeForGameSlug,
  type ArcadeGameOptions,
  type ArcadePackMode,
  type CrosswordItem,
  type GroupingItem,
  type OrderingItem,
  type TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";

const ACTIVITY_SELECT =
  "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec";

const VALID_GAME_SLUGS = new Set<ArcadeGameTargetSlug>([
  "all",
  "balon-patlat",
  "kostebek-yakala",
  "labirent-avcisi",
  "ucak-yolculugu",
  "hafiza-kartlari",
  "bilgi-kartlari",
  "kacis-odasi",
  "kisa-cevap",
  "blok-cek",
  "kart-yarisi",
  "patron-savasi",
  "matching",
  "quiz_marathon",
  "word_search",
  "bosluk-doldurma",
  "true_false",
  "ordering",
  "grouping",
  "crossword",
]);

function normalizeGrammarQuestions(raw: unknown): GrammarBlankQuestion[] {
  if (!Array.isArray(raw)) return [];
  const out: GrammarBlankQuestion[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<GrammarBlankQuestion>;
    const sentence = String(obj.sentence ?? "").trim();
    const answer = String(obj.answer ?? "").trim();
    const options = Array.isArray(obj.options)
      ? Array.from(
          new Set(obj.options.map((o) => String(o).trim()).filter(Boolean))
        )
      : [];
    if (!sentence || !answer || options.length < 2) return;
    if (!options.some((o) => o.toLowerCase() === answer.toLowerCase())) {
      options.unshift(answer);
    }
    const normalizedSentence = sentence.includes("___")
      ? sentence
      : sentence.replace(/_+/, "___");
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `gq_${Date.now()}_${idx}`,
      unitSlug:
        typeof obj.unitSlug === "string" && obj.unitSlug.trim()
          ? obj.unitSlug.trim()
          : "general",
      grammarTopic:
        typeof obj.grammarTopic === "string" && obj.grammarTopic.trim()
          ? obj.grammarTopic.trim()
          : "Grammar",
      sentence: normalizedSentence,
      options: options.slice(0, 4),
      answer,
      explanation: String(obj.explanation ?? "").trim(),
    });
  });
  return out;
}

function normalizeWords(raw: unknown, idPrefix = "custom"): Word[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Word[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<Word> & { english?: string; turkish?: string };
    const en = String(obj.en ?? obj.english ?? "").trim();
    const tr = String(obj.tr ?? obj.turkish ?? "").trim();
    if (!en || !tr) return;
    const key = en.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const emoji =
      typeof obj.emoji === "string" && obj.emoji.trim()
        ? obj.emoji.trim().slice(0, 8)
        : undefined;
    const imageUrl =
      typeof obj.imageUrl === "string" && obj.imageUrl.trim()
        ? obj.imageUrl.trim()
        : undefined;
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `${idPrefix}_${Date.now()}_${idx}`,
      en,
      tr,
      category:
        typeof obj.category === "string" && obj.category.trim()
          ? obj.category.trim()
          : "Genel",
      ...(emoji ? { emoji } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    });
  });
  return out;
}

function normalizeTrueFalseItems(raw: unknown): TrueFalseItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TrueFalseItem[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<TrueFalseItem>;
    const statement = String(obj.statement ?? "").trim();
    if (!statement) return;
    const imageUrl =
      typeof obj.imageUrl === "string" && obj.imageUrl.trim()
        ? obj.imageUrl.trim()
        : undefined;
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `tf_${Date.now()}_${idx}`,
      statement,
      isTrue: Boolean(obj.isTrue),
      explanation: String(obj.explanation ?? "").trim(),
      ...(imageUrl ? { imageUrl } : {}),
    });
  });
  return out;
}

function normalizeOrderingItems(raw: unknown): OrderingItem[] {
  if (!Array.isArray(raw)) return [];
  const out: OrderingItem[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<OrderingItem>;
    const items = Array.isArray(obj.items)
      ? obj.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
      : [];
    if (items.length < 2) return;
    const imageUrl =
      typeof obj.imageUrl === "string" && obj.imageUrl.trim()
        ? obj.imageUrl.trim()
        : undefined;
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `ord_${Date.now()}_${idx}`,
      prompt: String(obj.prompt ?? "").trim() || "Doğru sıraya dizin",
      items,
      hint: String(obj.hint ?? "").trim(),
      ...(imageUrl ? { imageUrl } : {}),
    });
  });
  return out;
}

function normalizeGroupingItems(raw: unknown): GroupingItem[] {
  if (!Array.isArray(raw)) return [];
  const out: GroupingItem[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<GroupingItem>;
    const name = String(obj.name ?? "").trim();
    const words = Array.isArray(obj.words)
      ? Array.from(
          new Set(obj.words.map((x) => String(x).trim()).filter(Boolean))
        ).slice(0, 14)
      : [];
    if (!name || words.length < 1) return;
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `grp_${Date.now()}_${idx}`,
      name,
      words,
    });
  });
  return out;
}

function normalizeCrosswordItems(raw: unknown): CrosswordItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CrosswordItem[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== "object") return;
    const obj = item as Partial<CrosswordItem>;
    const answer = String(obj.answer ?? "")
      .trim()
      .replace(/[^a-zA-Z0-9-]/g, "")
      .toUpperCase();
    const clue = String(obj.clue ?? "").trim();
    if (answer.length < 2 || !clue) return;
    const key = answer.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim()
          : `cw_${Date.now()}_${idx}`,
      answer,
      clue,
    });
  });
  return out;
}

function normalizeDueDate(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59.000Z`
    : trimmed;
  const ms = Date.parse(dateStr);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(ACTIVITY_SELECT)
    .eq("school_id", teacher.school_id)
    .eq("type", "game")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const packs = (data ?? [])
    .map(parseArcadePackRow)
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const submissionCounts: Record<string, number> = {};
  if (packs.length > 0) {
    const ids = packs.map((p) => p.id);
    const { data: subs } = await supabase
      .from("activity_submissions")
      .select("activity_id")
      .in("activity_id", ids);
    for (const s of subs ?? []) {
      const aid = String(s.activity_id ?? "");
      if (aid) submissionCounts[aid] = (submissionCounts[aid] ?? 0) + 1;
    }
  }

  return NextResponse.json({ packs, submissionCounts });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    duplicateFromId?: string;
    title?: string;
    topic?: string;
    mode?: ArcadePackMode;
    gameSlug?: ArcadeGameTargetSlug;
    unitSlug?: string | null;
    unitId?: string | null;
    difficulty?: Difficulty;
    useAsDefault?: boolean;
    targetClassIds?: string[];
    isPublished?: boolean;
    notes?: string;
    words?: unknown;
    distractors?: unknown;
    options?: Partial<ArcadeGameOptions>;
    dueDate?: string | null;
    grammarQuestions?: unknown;
    trueFalseItems?: unknown;
    orderingItems?: unknown;
    groupingItems?: unknown;
    crosswordItems?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  // Duplicate existing game pack as a fresh DRAFT
  if (body.duplicateFromId) {
    const { data: sourceRow, error: sourceErr } = await supabase
      .from("activities")
      .select(ACTIVITY_SELECT)
      .eq("id", body.duplicateFromId)
      .eq("school_id", teacher.school_id)
      .eq("type", "game")
      .single();

    if (sourceErr || !sourceRow) {
      return NextResponse.json(
        { error: "Kopyalanacak etkinlik bulunamadı." },
        { status: 404 }
      );
    }

    const parsedSource = parseArcadePackRow(sourceRow);
    if (!parsedSource) {
      return NextResponse.json(
        { error: "Etkinlik verisi geçersiz." },
        { status: 400 }
      );
    }

    const clonedPayload: ArcadePackPayload = {
      ...parsedSource.payload,
      useAsDefault: false,
    };
    const copyTitle = `${parsedSource.title} (Kopya)`.slice(0, 120);

    const { data: insertedCopy, error: copyErr } = await supabase
      .from("activities")
      .insert({
        school_id: teacher.school_id,
        teacher_id: teacher.id,
        title: copyTitle,
        description: serializeArcadePack(clonedPayload),
        type: "game",
        target_class_ids: parsedSource.targetClassIds,
        question_count: getArcadePackItemCount(clonedPayload),
        time_limit_sec: clonedPayload.options?.timeLimitSec ?? null,
        due_date: null,
        is_published: false,
      })
      .select(ACTIVITY_SELECT)
      .single();

    if (copyErr || !insertedCopy) {
      return NextResponse.json(
        { error: copyErr?.message ?? "Etkinlik kopyalanamadı." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      pack: parseArcadePackRow(insertedCopy),
    });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: "Etkinlik başlığı zorunludur." },
      { status: 400 }
    );
  }

  const resolvedMode: ArcadePackMode = (() => {
    if (
      body.mode === "grammar_fill" ||
      body.mode === "true_false" ||
      body.mode === "ordering" ||
      body.mode === "grouping" ||
      body.mode === "crossword" ||
      body.mode === "vocab"
    ) {
      return body.mode;
    }
    if (body.gameSlug) return resolveModeForGameSlug(body.gameSlug);
    return "vocab";
  })();

  const words = resolvedMode === "vocab" ? normalizeWords(body.words, "word") : [];
  const distractors =
    resolvedMode === "vocab" ? normalizeWords(body.distractors, "dist") : [];
  const grammarQuestions =
    resolvedMode === "grammar_fill"
      ? normalizeGrammarQuestions(body.grammarQuestions)
      : [];
  const trueFalseItems =
    resolvedMode === "true_false"
      ? normalizeTrueFalseItems(body.trueFalseItems)
      : [];
  const orderingItems =
    resolvedMode === "ordering"
      ? normalizeOrderingItems(body.orderingItems)
      : [];
  const groupingItems =
    resolvedMode === "grouping"
      ? normalizeGroupingItems(body.groupingItems)
      : [];
  const crosswordItems =
    resolvedMode === "crossword"
      ? normalizeCrosswordItems(body.crosswordItems)
      : [];

  if (resolvedMode === "grammar_fill" && grammarQuestions.length < 2) {
    return NextResponse.json(
      { error: "Boşluk doldurma oyunu için en az 2 soru eklemelisiniz." },
      { status: 400 }
    );
  }
  if (resolvedMode === "true_false" && trueFalseItems.length < 2) {
    return NextResponse.json(
      { error: "Doğru / Yanlış oyunu için en az 2 ifade eklemelisiniz." },
      { status: 400 }
    );
  }
  if (resolvedMode === "ordering" && orderingItems.length < 1) {
    return NextResponse.json(
      { error: "Sıralama oyunu için en az 1 soru eklemelisiniz." },
      { status: 400 }
    );
  }
  if (resolvedMode === "grouping" && groupingItems.length < 2) {
    return NextResponse.json(
      { error: "Gruplandırma oyunu için en az 2 kategori grubu eklemelisiniz." },
      { status: 400 }
    );
  }
  if (resolvedMode === "crossword" && crosswordItems.length < 2) {
    return NextResponse.json(
      { error: "Bulmaca için en az 2 kelime eklemelisiniz." },
      { status: 400 }
    );
  }
  if (resolvedMode === "vocab" && words.length < 2) {
    return NextResponse.json(
      { error: "Bir oyun oluşturmak için en az 2 kelime eklemelisiniz." },
      { status: 400 }
    );
  }

  const gameSlug: ArcadeGameTargetSlug =
    resolvedMode === "grammar_fill"
      ? "bosluk-doldurma"
      : resolvedMode === "true_false"
        ? "true_false"
        : resolvedMode === "ordering"
          ? "ordering"
          : resolvedMode === "grouping"
            ? "grouping"
            : resolvedMode === "crossword"
              ? "crossword"
              : body.gameSlug && VALID_GAME_SLUGS.has(body.gameSlug)
                ? body.gameSlug
                : "all";

  const difficulty: Difficulty =
    body.difficulty === "medium" || body.difficulty === "hard"
      ? body.difficulty
      : "easy";

  const options = normalizeGameOptions(body.options);
  const dueDate = normalizeDueDate(body.dueDate);

  const payload: ArcadePackPayload = {
    mode: resolvedMode,
    gameSlug,
    ...(body.topic?.trim() ? { topic: body.topic.trim() } : {}),
    unitSlug: body.unitSlug || null,
    unitId: body.unitId || null,
    difficulty,
    useAsDefault: Boolean(body.useAsDefault),
    notes: body.notes?.trim() || "",
    words,
    ...(distractors.length > 0 ? { distractors } : {}),
    options,
    ...(grammarQuestions.length > 0 ? { grammarQuestions } : {}),
    ...(trueFalseItems.length > 0 ? { trueFalseItems } : {}),
    ...(orderingItems.length > 0 ? { orderingItems } : {}),
    ...(groupingItems.length > 0 ? { groupingItems } : {}),
    ...(crosswordItems.length > 0 ? { crosswordItems } : {}),
  };

  const targetClassIds = Array.isArray(body.targetClassIds)
    ? body.targetClassIds.filter((id) => typeof id === "string" && id.trim())
    : [];

  if (payload.useAsDefault) {
    const { data: existingRows } = await supabase
      .from("activities")
      .select(ACTIVITY_SELECT)
      .eq("school_id", teacher.school_id)
      .eq("type", "game");

    const existingPacks = (existingRows ?? [])
      .map(parseArcadePackRow)
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    for (const old of existingPacks) {
      if (old.payload.useAsDefault && old.payload.gameSlug === gameSlug) {
        await supabase
          .from("activities")
          .update({
            description: serializeArcadePack({
              ...old.payload,
              useAsDefault: false,
            }),
          })
          .eq("id", old.id)
          .eq("school_id", teacher.school_id);
      }
    }
  }

  // Default to DRAFT (is_published = false) unless explicitly requested as true
  const isPublished = body.isPublished === true;

  const { data: inserted, error } = await supabase
    .from("activities")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      title,
      description: serializeArcadePack(payload),
      type: "game",
      target_class_ids: targetClassIds,
      question_count: getArcadePackItemCount(payload),
      time_limit_sec: options.timeLimitSec,
      due_date: dueDate,
      is_published: isPublished,
    })
    .select(ACTIVITY_SELECT)
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message ?? "Etkinlik kaydedilemedi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    pack: parseArcadePackRow(inserted),
  });
}

export async function PATCH(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    id?: string;
    isPublished?: boolean;
    useAsDefault?: boolean;
    title?: string;
    topic?: string;
    notes?: string;
    difficulty?: Difficulty;
    gameSlug?: ArcadeGameTargetSlug;
    options?: Partial<ArcadeGameOptions>;
    dueDate?: string | null;
    targetClassIds?: string[];
    words?: unknown;
    distractors?: unknown;
    grammarQuestions?: unknown;
    trueFalseItems?: unknown;
    orderingItems?: unknown;
    groupingItems?: unknown;
    crosswordItems?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Etkinlik ID gerekli." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: row, error: fetchErr } = await supabase
    .from("activities")
    .select(ACTIVITY_SELECT)
    .eq("id", body.id)
    .eq("school_id", teacher.school_id)
    .eq("type", "game")
    .single();

  if (fetchErr || !row) {
    return NextResponse.json({ error: "Etkinlik bulunamadı." }, { status: 404 });
  }

  const parsed = parseArcadePackRow(row);
  if (!parsed) {
    return NextResponse.json(
      { error: "Geçersiz oyun paketi." },
      { status: 400 }
    );
  }

  const updates: Record<string, unknown> = {};
  const nextPayload: ArcadePackPayload = { ...parsed.payload };
  const mode: ArcadePackMode =
    nextPayload.mode ?? resolveModeForGameSlug(nextPayload.gameSlug);
  let payloadChanged = false;

  if (typeof body.title === "string" && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (typeof body.isPublished === "boolean") {
    updates.is_published = body.isPublished;
  }
  if (body.dueDate !== undefined) {
    updates.due_date = normalizeDueDate(body.dueDate);
  }
  if (Array.isArray(body.targetClassIds)) {
    updates.target_class_ids = body.targetClassIds.filter(
      (id) => typeof id === "string" && id.trim()
    );
  }
  if (body.topic !== undefined) {
    nextPayload.topic = body.topic.trim() || undefined;
    payloadChanged = true;
  }
  if (body.notes !== undefined) {
    nextPayload.notes = body.notes.trim();
    payloadChanged = true;
  }
  if (
    body.difficulty === "easy" ||
    body.difficulty === "medium" ||
    body.difficulty === "hard"
  ) {
    nextPayload.difficulty = body.difficulty;
    payloadChanged = true;
  }

  if (body.words !== undefined && mode === "vocab") {
    const normalized = normalizeWords(body.words, "word");
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "En az 2 kelime olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.words = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.distractors !== undefined && mode === "vocab") {
    const normalizedDist = normalizeWords(body.distractors, "dist");
    nextPayload.distractors =
      normalizedDist.length > 0 ? normalizedDist : undefined;
    payloadChanged = true;
  }

  if (body.grammarQuestions !== undefined && mode === "grammar_fill") {
    const normalized = normalizeGrammarQuestions(body.grammarQuestions);
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "En az 2 boşluk doldurma sorusu olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.grammarQuestions = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.trueFalseItems !== undefined && mode === "true_false") {
    const normalized = normalizeTrueFalseItems(body.trueFalseItems);
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "En az 2 Doğru / Yanlış ifadesi olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.trueFalseItems = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.orderingItems !== undefined && mode === "ordering") {
    const normalized = normalizeOrderingItems(body.orderingItems);
    if (normalized.length < 1) {
      return NextResponse.json(
        { error: "En az 1 sıralama sorusu olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.orderingItems = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.groupingItems !== undefined && mode === "grouping") {
    const normalized = normalizeGroupingItems(body.groupingItems);
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "En az 2 kategori grubu olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.groupingItems = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.crosswordItems !== undefined && mode === "crossword") {
    const normalized = normalizeCrosswordItems(body.crosswordItems);
    if (normalized.length < 2) {
      return NextResponse.json(
        { error: "En az 2 bulmaca kelimesi olmalıdır." },
        { status: 400 }
      );
    }
    nextPayload.crosswordItems = normalized;
    updates.question_count = normalized.length;
    payloadChanged = true;
  }

  if (body.options !== undefined) {
    const nextOptions = normalizeGameOptions({
      ...(nextPayload.options ?? {}),
      ...body.options,
    });
    nextPayload.options = nextOptions;
    updates.time_limit_sec = nextOptions.timeLimitSec;
    payloadChanged = true;
  }

  // Template switch ("Şablon Değiştir")
  if (body.gameSlug && VALID_GAME_SLUGS.has(body.gameSlug)) {
    const targetMode = resolveModeForGameSlug(body.gameSlug);
    if (mode !== "vocab" && targetMode !== mode) {
      return NextResponse.json(
        {
          error:
            "Bu oyun türü yalnızca kendi veri yapısıyla oynanabilir. İçerik formatı değiştirilemez.",
        },
        { status: 400 }
      );
    }
    if (mode === "vocab" && targetMode !== "vocab") {
      return NextResponse.json(
        {
          error:
            "Kelime paketleri yalnızca kelime tabanlı oyun şablonlarına dönüştürülebilir.",
        },
        { status: 400 }
      );
    }
    nextPayload.gameSlug = body.gameSlug;
    if (
      (body.gameSlug === "kostebek-yakala" ||
        body.gameSlug === "balon-patlat") &&
      (!nextPayload.distractors || nextPayload.distractors.length === 0)
    ) {
      const auto = getOtherUnitLessonDistractors(
        nextPayload.words,
        nextPayload.unitSlug,
        Math.max(8, nextPayload.words.length)
      );
      if (auto.length > 0) {
        nextPayload.distractors = auto;
      }
    }
    payloadChanged = true;
  }

  if (typeof body.useAsDefault === "boolean") {
    if (body.useAsDefault) {
      const { data: existingRows } = await supabase
        .from("activities")
        .select(ACTIVITY_SELECT)
        .eq("school_id", teacher.school_id)
        .eq("type", "game");

      for (const r of existingRows ?? []) {
        if (r.id === row.id) continue;
        const p = parseArcadePackRow(r);
        if (
          p?.payload.useAsDefault &&
          p.payload.gameSlug === nextPayload.gameSlug
        ) {
          await supabase
            .from("activities")
            .update({
              description: serializeArcadePack({
                ...p.payload,
                useAsDefault: false,
              }),
            })
            .eq("id", p.id)
            .eq("school_id", teacher.school_id);
        }
      }
    }
    nextPayload.useAsDefault = body.useAsDefault;
    payloadChanged = true;
  }

  if (payloadChanged) {
    updates.description = serializeArcadePack(nextPayload);
  }

  const { data: updated, error: updErr } = await supabase
    .from("activities")
    .update(updates)
    .eq("id", row.id)
    .eq("school_id", teacher.school_id)
    .select(ACTIVITY_SELECT)
    .single();

  if (updErr || !updated) {
    return NextResponse.json(
      { error: updErr?.message ?? "Güncellenemedi." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    pack: parseArcadePackRow(updated),
  });
}

export async function DELETE(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Etkinlik ID gerekli." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .eq("type", "game");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
