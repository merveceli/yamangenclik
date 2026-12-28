import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  GEMINI_SINGLE_ATTEMPT_OPTIONS,
  extractInteractionText,
  formatGeminiError,
  getGeminiClient,
  isGeminiConfigured,
  isGeminiFallbackEligibleError,
  parseJsonResponse,
  sanitizeGeminiErrorMessage,
} from "@/lib/ai/genai";
import type {
  ArcadePackMode,
  CrosswordItem,
  GroupingItem,
  OrderingItem,
  TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";

export const runtime = "nodejs";
export const maxDuration = 60;

const REFINE_SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    title: { type: "string" },
    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
    words: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          en: { type: "string" },
          tr: { type: "string" },
          category: { type: "string" },
          imageUrl: { type: "string" },
        },
        required: ["en", "tr"],
      },
    },
    grammarQuestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          sentence: { type: "string" },
          answer: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          explanation: { type: "string" },
          grammarTopic: { type: "string" },
        },
        required: ["sentence", "answer", "options"],
      },
    },
    trueFalseItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          statement: { type: "string" },
          isTrue: { type: "boolean" },
          explanation: { type: "string" },
        },
        required: ["statement", "isTrue"],
      },
    },
    orderingItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          prompt: { type: "string" },
          items: { type: "array", items: { type: "string" } },
          hint: { type: "string" },
        },
        required: ["prompt", "items"],
      },
    },
    groupingItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          words: { type: "array", items: { type: "string" } },
        },
        required: ["name", "words"],
      },
    },
    crosswordItems: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          answer: { type: "string" },
          clue: { type: "string" },
        },
        required: ["answer", "clue"],
      },
    },
  },
  required: ["summary"],
} as const;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`Gemini request timeout after ${ms}ms`));
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

interface RefineBody {
  instruction?: string;
  currentPack?: {
    title?: string;
    topic?: string;
    mode?: ArcadePackMode;
    gameSlug?: string;
    difficulty?: Difficulty;
    words?: Word[];
    grammarQuestions?: GrammarBlankQuestion[];
    trueFalseItems?: TrueFalseItem[];
    orderingItems?: OrderingItem[];
    groupingItems?: GroupingItem[];
    crosswordItems?: CrosswordItem[];
  };
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json(
      {
        error:
          "Yapay zekâ servisi şu anda yapılandırılmamış. Lütfen yöneticinizle iletişime geçin.",
      },
      { status: 500 }
    );
  }

  let body: RefineBody;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const instruction = String(body.instruction ?? "").trim().slice(0, 1000);
  const current = body.currentPack;
  if (!instruction || !current?.mode) {
    return NextResponse.json(
      { error: "Lütfen yapmak istediğiniz değişikliği kısaca yazın." },
      { status: 400 }
    );
  }

  const mode = current.mode;
  const currentItemsJson = (() => {
    if (mode === "grammar_fill") return current.grammarQuestions ?? [];
    if (mode === "true_false") return current.trueFalseItems ?? [];
    if (mode === "ordering") return current.orderingItems ?? [];
    if (mode === "grouping") return current.groupingItems ?? [];
    if (mode === "crossword") return current.crosswordItems ?? [];
    return current.words ?? [];
  })();

  const fieldName =
    mode === "grammar_fill"
      ? "grammarQuestions"
      : mode === "true_false"
        ? "trueFalseItems"
        : mode === "ordering"
          ? "orderingItems"
          : mode === "grouping"
            ? "groupingItems"
            : mode === "crossword"
              ? "crosswordItems"
              : "words";

  const promptText = `Mevcut oyun bilgileri:
- Başlık: ${current.title || "Etkinlik"}
- Konu: ${current.topic || "Genel"}
- Oyun türü (mode): ${mode} (${current.gameSlug || ""})
- Zorluk: ${current.difficulty || "easy"}
- Mevcut içerik (${fieldName}):
${JSON.stringify(currentItemsJson, null, 2)}

Öğretmenin düzenleme isteği:
"${instruction}"

KRİTİK KURALLAR:
1. Yalnızca istenen değişikliği uygula; dokunulmaması gereken mevcut öğeleri ve onların "id" değerlerini AYNEN koru. Oyunun tamamını silip sıfırdan yazma.
2. Eğer öğretmen yeni soru/kelime eklenmesini isterse (ör. "5 yeni soru ekle"), mevcut tüm öğeleri koru ve sonuna yeni öğeler ekle (benzersiz id ile, ör. "ai_add_1").
3. Eğer öğretmen daha kolay veya daha zor yapılmasını isterse, mevcut öğelerin anlamını bozmadan seviyeyi/çeldiricileri güncelle ve "difficulty" alanını güncelle.
4. Mevcut öğelerdeki "imageUrl" alanlarını silme (öğretmen açıkça silmesini istemedikçe).
5. Sonucu "${fieldName}" alanında tam liste olarak döndür.
6. "summary" alanına öğretmene yönelik 1 kısa, net Türkçe cümleyle tam olarak hangi değişiklikleri yaptığını yaz.`;

  const systemInstruction =
    "Sen 5. sınıf İngilizce öğretmeninin mevcut oyun içeriğini hedefe yönelik olarak düzenleyen yardımcı asistanısın. Yalnızca istenen değişiklikleri uygular, mevcut ID ve öğeleri korursun. Yalnızca istenen JSON şemasını döndürürsün.";

  try {
    const ai = getGeminiClient();
    const run = (model: string, thinkingLevel: "low" | "minimal", timeoutMs: number) =>
      withTimeout(
        ai.interactions.create(
          {
            model,
            input: promptText,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: thinkingLevel },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: REFINE_SCHEMA,
            },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: timeoutMs }
        ),
        timeoutMs + 2_000
      );

    let interaction;
    try {
      interaction = await run(DEFAULT_GEMINI_MODEL, "low", 26_000);
    } catch (primaryErr) {
      if (!isGeminiFallbackEligibleError(primaryErr)) throw primaryErr;
      console.warn(
        `[studio/refine] Primary model failed, trying fallback:`,
        sanitizeGeminiErrorMessage(primaryErr)
      );
      interaction = await run(FALLBACK_GEMINI_MODEL, "minimal", 22_000);
    }

    const rawText = extractInteractionText(interaction);
    if (!rawText) {
      return NextResponse.json(
        { error: "Yapay zekâ boş yanıt döndürdü. Lütfen tekrar deneyin." },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<{
      summary?: string;
      title?: string;
      difficulty?: string;
      words?: Array<Record<string, unknown>>;
      grammarQuestions?: Array<Record<string, unknown>>;
      trueFalseItems?: Array<Record<string, unknown>>;
      orderingItems?: Array<Record<string, unknown>>;
      groupingItems?: Array<Record<string, unknown>>;
      crosswordItems?: Array<Record<string, unknown>>;
    }>(rawText, {});

    const summary =
      String(parsed.summary ?? "").trim() || "İstediğiniz düzenlemeler uygulandı.";
    const title =
      typeof parsed.title === "string" && parsed.title.trim()
        ? parsed.title.trim()
        : undefined;
    const difficulty: Difficulty | undefined =
      parsed.difficulty === "easy" ||
      parsed.difficulty === "medium" ||
      parsed.difficulty === "hard"
        ? parsed.difficulty
        : undefined;

    if (mode === "vocab") {
      const existingImgMap = new Map<string, string>();
      for (const w of current.words ?? []) {
        if (w.imageUrl) existingImgMap.set(w.en.toLowerCase(), w.imageUrl);
      }
      const seen = new Set<string>();
      const words: Word[] = (Array.isArray(parsed.words) ? parsed.words : [])
        .map((item, idx) => {
          const en = String(item.en ?? "").trim();
          const tr = String(item.tr ?? "").trim();
          const rawImg =
            typeof item.imageUrl === "string" && item.imageUrl.trim()
              ? item.imageUrl.trim()
              : existingImgMap.get(en.toLowerCase());
          return {
            id:
              typeof item.id === "string" && item.id.trim()
                ? item.id.trim()
                : `ref_w_${Date.now()}_${idx}`,
            en,
            tr,
            category: String(item.category ?? "").trim() || current.topic || "Genel",
            ...(rawImg ? { imageUrl: rawImg } : {}),
          };
        })
        .filter((w) => {
          if (!w.en || !w.tr) return false;
          const k = w.en.toLowerCase();
          if (seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 30);

      if (words.length < 2) {
        return NextResponse.json(
          { error: "Düzenleme sonrası en az 2 kelime kalmalı. İsteğinizi netleştirip tekrar deneyin." },
          { status: 422 }
        );
      }
      return NextResponse.json({ summary, title, difficulty, words });
    }

    if (mode === "grammar_fill") {
      const grammarQuestions: GrammarBlankQuestion[] = (
        Array.isArray(parsed.grammarQuestions) ? parsed.grammarQuestions : []
      )
        .map((q, idx) => {
          const sentenceRaw = String(q.sentence ?? "").trim();
          const answer = String(q.answer ?? "").trim();
          const opts = Array.from(
            new Set(
              (Array.isArray(q.options) ? q.options : [])
                .map((o) => String(o).trim())
                .filter(Boolean)
            )
          );
          if (answer && !opts.some((o) => o.toLowerCase() === answer.toLowerCase())) {
            opts.unshift(answer);
          }
          return {
            id:
              typeof q.id === "string" && q.id.trim()
                ? q.id.trim()
                : `ref_gq_${Date.now()}_${idx}`,
            unitSlug: "general",
            grammarTopic: String(q.grammarTopic ?? "Grammar").trim() || "Grammar",
            sentence: sentenceRaw.includes("___")
              ? sentenceRaw
              : sentenceRaw.replace(/_+/, "___"),
            options: opts.slice(0, 4),
            answer,
            explanation: String(q.explanation ?? "").trim(),
          };
        })
        .filter((q) => q.sentence && q.answer && q.options.length >= 2)
        .slice(0, 25);

      if (grammarQuestions.length < 2) {
        return NextResponse.json(
          { error: "Düzenleme sonrası en az 2 boşluk doldurma sorusu kalmalı." },
          { status: 422 }
        );
      }
      return NextResponse.json({ summary, title, difficulty, grammarQuestions });
    }

    if (mode === "true_false") {
      const trueFalseItems: TrueFalseItem[] = (
        Array.isArray(parsed.trueFalseItems) ? parsed.trueFalseItems : []
      )
        .map((item, idx) => ({
          id:
            typeof item.id === "string" && item.id.trim()
              ? item.id.trim()
              : `ref_tf_${Date.now()}_${idx}`,
          statement: String(item.statement ?? "").trim(),
          isTrue: Boolean(item.isTrue),
          explanation: String(item.explanation ?? "").trim(),
        }))
        .filter((i) => i.statement.length > 0)
        .slice(0, 25);

      if (trueFalseItems.length < 2) {
        return NextResponse.json(
          { error: "Düzenleme sonrası en az 2 Doğru / Yanlış ifadesi kalmalı." },
          { status: 422 }
        );
      }
      return NextResponse.json({ summary, title, difficulty, trueFalseItems });
    }

    if (mode === "ordering") {
      const orderingItems: OrderingItem[] = (
        Array.isArray(parsed.orderingItems) ? parsed.orderingItems : []
      )
        .map((item, idx) => ({
          id:
            typeof item.id === "string" && item.id.trim()
              ? item.id.trim()
              : `ref_ord_${Date.now()}_${idx}`,
          prompt: String(item.prompt ?? "").trim() || "Doğru sıraya dizin",
          items: (Array.isArray(item.items) ? item.items : [])
            .map((x) => String(x).trim())
            .filter(Boolean)
            .slice(0, 10),
          hint: String(item.hint ?? "").trim(),
        }))
        .filter((i) => i.items.length >= 2)
        .slice(0, 15);

      if (orderingItems.length < 1) {
        return NextResponse.json(
          { error: "Düzenleme sonrası en az 1 sıralama sorusu kalmalı." },
          { status: 422 }
        );
      }
      return NextResponse.json({ summary, title, difficulty, orderingItems });
    }

    if (mode === "grouping") {
      const groupingItems: GroupingItem[] = (
        Array.isArray(parsed.groupingItems) ? parsed.groupingItems : []
      )
        .map((item, idx) => ({
          id:
            typeof item.id === "string" && item.id.trim()
              ? item.id.trim()
              : `ref_grp_${Date.now()}_${idx}`,
          name: String(item.name ?? "").trim(),
          words: Array.from(
            new Set(
              (Array.isArray(item.words) ? item.words : [])
                .map((x) => String(x).trim())
                .filter(Boolean)
            )
          ).slice(0, 14),
        }))
        .filter((i) => i.name.length > 0 && i.words.length >= 1)
        .slice(0, 6);

      if (groupingItems.length < 2) {
        return NextResponse.json(
          { error: "Düzenleme sonrası en az 2 kategori grubu kalmalı." },
          { status: 422 }
        );
      }
      return NextResponse.json({ summary, title, difficulty, groupingItems });
    }

    // crossword
    const seen = new Set<string>();
    const crosswordItems: CrosswordItem[] = (
      Array.isArray(parsed.crosswordItems) ? parsed.crosswordItems : []
    )
      .map((item, idx) => ({
        id:
          typeof item.id === "string" && item.id.trim()
            ? item.id.trim()
            : `ref_cw_${Date.now()}_${idx}`,
        answer: String(item.answer ?? "")
          .trim()
          .replace(/[^a-zA-Z]/g, "")
          .toUpperCase(),
        clue: String(item.clue ?? "").trim(),
      }))
      .filter((item) => {
        if (item.answer.length < 2 || !item.clue) return false;
        const k = item.answer.toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 18);

    if (crosswordItems.length < 2) {
      return NextResponse.json(
        { error: "Düzenleme sonrası en az 2 bulmaca kelimesi kalmalı." },
        { status: 422 }
      );
    }
    return NextResponse.json({ summary, title, difficulty, crosswordItems });
  } catch (err) {
    console.error("[studio/refine] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
