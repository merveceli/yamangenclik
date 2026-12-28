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
  normalizeGameOptions,
  type ArcadeGameOptions,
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
  "kacis-odasi",
  "kisa-cevap",
  "blok-cek",
  "kart-yarisi",
  "patron-savasi",
  "matching",
  "quiz_marathon",
  "bosluk-doldurma",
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
    });
  });
  return out;
}

function normalizeDueDate(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Accept YYYY-MM-DD or full ISO timestamp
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

  return NextResponse.json({ packs });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    title?: string;
    mode?: "vocab" | "grammar_fill";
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
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: "Oyun başlığı zorunludur." },
      { status: 400 }
    );
  }

  const isGrammar =
    body.mode === "grammar_fill" || body.gameSlug === "bosluk-doldurma";
  const words = isGrammar ? [] : normalizeWords(body.words, "word");
  const distractors = isGrammar
    ? []
    : normalizeWords(body.distractors, "dist");
  const grammarQuestions = isGrammar
    ? normalizeGrammarQuestions(body.grammarQuestions)
    : [];

  if (isGrammar && grammarQuestions.length < 2) {
    return NextResponse.json(
      {
        error:
          "Grammar boşluk doldurma oyunu için en az 2 soru eklemelisiniz.",
      },
      { status: 400 }
    );
  }
  if (!isGrammar && words.length < 2) {
    return NextResponse.json(
      { error: "Bir oyun oluşturmak için en az 2 kelime eklemelisiniz." },
      { status: 400 }
    );
  }

  const gameSlug: ArcadeGameTargetSlug = isGrammar
    ? "bosluk-doldurma"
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
    mode: isGrammar ? "grammar_fill" : "vocab",
    gameSlug,
    unitSlug: body.unitSlug || null,
    unitId: body.unitId || null,
    difficulty,
    useAsDefault: Boolean(body.useAsDefault),
    notes: body.notes?.trim() || "",
    words,
    ...(distractors.length > 0 ? { distractors } : {}),
    options,
    grammarQuestions: isGrammar ? grammarQuestions : undefined,
  };

  const targetClassIds = Array.isArray(body.targetClassIds)
    ? body.targetClassIds.filter((id) => typeof id === "string" && id.trim())
    : [];

  const supabase = await createSupabaseServerClient();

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

  const { data: inserted, error } = await supabase
    .from("activities")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      title,
      description: serializeArcadePack(payload),
      type: "game",
      target_class_ids: targetClassIds,
      question_count: isGrammar ? grammarQuestions.length : words.length,
      time_limit_sec: options.timeLimitSec,
      due_date: dueDate,
      is_published: body.isPublished !== false,
    })
    .select(ACTIVITY_SELECT)
    .single();

  if (error || !inserted) {
    return NextResponse.json(
      { error: error?.message ?? "Oyun kaydedilemedi." },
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
    gameSlug?: ArcadeGameTargetSlug;
    options?: Partial<ArcadeGameOptions>;
    dueDate?: string | null;
    targetClassIds?: string[];
    words?: unknown;
    distractors?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Oyun ID gerekli." }, { status: 400 });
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
    return NextResponse.json({ error: "Oyun bulunamadı." }, { status: 404 });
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

  if (body.words !== undefined && nextPayload.mode !== "grammar_fill") {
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

  if (body.distractors !== undefined && nextPayload.mode !== "grammar_fill") {
    const normalizedDist = normalizeWords(body.distractors, "dist");
    nextPayload.distractors = normalizedDist.length > 0 ? normalizedDist : undefined;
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
    if (nextPayload.mode === "grammar_fill" && body.gameSlug !== "bosluk-doldurma") {
      return NextResponse.json(
        { error: "Grammar soruları sadece Grammar Boşluk Doldurma şablonunda kullanılabilir." },
        { status: 400 }
      );
    }
    nextPayload.gameSlug = body.gameSlug;
    // Automatically populate cross-unit distractors when switching to target/distractor games
    if (
      (body.gameSlug === "kostebek-yakala" || body.gameSlug === "balon-patlat") &&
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
    return NextResponse.json({ error: "Oyun ID gerekli." }, { status: 400 });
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
