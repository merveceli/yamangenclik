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
import {
  WordDocumentError,
  extractWordDocumentText,
  isWordFile,
} from "@/lib/files/word-document";
import {
  type ArcadeGameTargetSlug,
  type ArcadePackMode,
  type CrosswordItem,
  type GroupingItem,
  type OrderingItem,
  type TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import {
  ALL_TEMPLATE_SLUGS,
  PADLET_ARCADE_GAME_TYPES,
  getTeacherTemplateBySlug,
  type TeacherTemplateSlug,
} from "@/lib/games/teacher-studio-templates";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;
const GEMINI_TIMEOUT_MS = 50_000;

const AUTO_ALLOWED_SLUGS = new Set<ArcadeGameTargetSlug>([
  "quiz_marathon",
  "matching",
  "word_search",
  "hafiza-kartlari",
  "bilgi-kartlari",
  "bosluk-doldurma",
  "true_false",
  "ordering",
  "grouping",
  "crossword",
]);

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

const STUDIO_GENERATE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    topic: { type: "string" },
    suggestedTemplate: { type: "string" },
    mode: {
      type: "string",
      enum: ["vocab", "grammar_fill", "true_false", "ordering", "grouping", "crossword"],
    },
    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
    targetClass: { type: "string", enum: ["all", "5A", "5B"] },
    reason: { type: "string" },
    extractedSummary: { type: "string" },
    words: {
      type: "array",
      items: {
        type: "object",
        properties: {
          en: { type: "string" },
          tr: { type: "string" },
          category: { type: "string" },
          example_sentence: { type: "string" },
          example_sentence_tr: { type: "string" },
        },
        required: ["en", "tr"],
      },
    },
    grammarQuestions: {
      type: "array",
      items: {
        type: "object",
        properties: {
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
          answer: { type: "string" },
          clue: { type: "string" },
        },
        required: ["answer", "clue"],
      },
    },
  },
  required: ["title", "suggestedTemplate", "mode", "difficulty", "reason"],
} as const;

interface SelectedWordInput {
  en: string;
  tr: string;
  category?: string;
  exampleSentence?: string;
  imageUrl?: string;
}

interface RawStudioOutput {
  title?: string;
  topic?: string;
  suggestedTemplate?: string;
  mode?: string;
  difficulty?: string;
  targetClass?: string;
  reason?: string;
  extractedSummary?: string;
  words?: Array<{
    en?: string;
    tr?: string;
    category?: string;
    example_sentence?: string;
    example_sentence_tr?: string;
  }>;
  grammarQuestions?: Array<{
    sentence?: string;
    answer?: string;
    options?: string[];
    explanation?: string;
    grammarTopic?: string;
  }>;
  trueFalseItems?: Array<{
    statement?: string;
    isTrue?: boolean;
    explanation?: string;
  }>;
  orderingItems?: Array<{
    prompt?: string;
    items?: string[];
    hint?: string;
  }>;
  groupingItems?: Array<{
    name?: string;
    words?: string[];
  }>;
  crosswordItems?: Array<{
    answer?: string;
    clue?: string;
  }>;
}

function getAllowedMime(
  file: File
): { kind: "text" | "word" | "image" | "document"; mime: string } | null {
  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();

  if (isWordFile(file)) {
    return {
      kind: "word",
      mime: name.endsWith(".doc")
        ? "application/msword"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }
  if (
    mime.startsWith("text/") ||
    name.endsWith(".txt") ||
    name.endsWith(".csv")
  ) {
    return { kind: "text", mime: "text/plain" };
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { kind: "document", mime: "application/pdf" };
  }
  if (
    mime.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name)
  ) {
    const resolved = mime.startsWith("image/")
      ? mime
      : name.endsWith(".png")
        ? "image/png"
        : name.endsWith(".webp")
          ? "image/webp"
          : name.endsWith(".heic")
            ? "image/heic"
            : name.endsWith(".heif")
              ? "image/heif"
              : "image/jpeg";
    return { kind: "image", mime: resolved };
  }
  return null;
}

function resolveModeForSlug(slug: string): ArcadePackMode {
  if (slug === "bosluk-doldurma") return "grammar_fill";
  if (slug === "true_false") return "true_false";
  if (slug === "ordering") return "ordering";
  if (slug === "grouping") return "grouping";
  if (slug === "crossword") return "crossword";
  return "vocab";
}

function inferClassFromPrompt(
  prompt: string,
  explicit: string
): "all" | "5A" | "5B" {
  // Explicit non-default choice from teacher UI always wins
  if (explicit === "5A" || explicit === "5B") return explicit;
  const upper = prompt.toUpperCase();
  const has5A = /\b5\s*[-/]?\s*A\b/.test(upper);
  const has5B = /\b5\s*[-/]?\s*B\b/.test(upper);
  if (has5A && !has5B) return "5A";
  if (has5B && !has5A) return "5B";
  return "all";
}

function inferDifficultyFromPrompt(
  prompt: string
): "easy" | "medium" | "hard" | null {
  const lower = prompt.toLowerCase();
  if (lower.includes("kolay") || lower.includes("basit") || lower.includes("easy")) {
    return "easy";
  }
  if (lower.includes("zor") || lower.includes("ileri") || lower.includes("hard")) {
    return "hard";
  }
  if (lower.includes("orta") || lower.includes("medium")) {
    return "medium";
  }
  return null;
}

function parseSelectedWords(raw: string): SelectedWordInput[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const out: SelectedWordInput[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Partial<SelectedWordInput>;
      const en = String(obj.en ?? "").trim();
      const tr = String(obj.tr ?? "").trim();
      if (!en || !tr) continue;
      const key = en.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({
        en,
        tr,
        category: typeof obj.category === "string" ? obj.category.trim() : undefined,
        exampleSentence:
          typeof obj.exampleSentence === "string" ? obj.exampleSentence.trim() : undefined,
        imageUrl: typeof obj.imageUrl === "string" ? obj.imageUrl.trim() : undefined,
      });
    }
    return out.slice(0, 30);
  } catch {
    return [];
  }
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[studio/generate] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      {
        error:
          "Yapay zekâ servisi şu anda yapılandırılmamış. Lütfen yöneticinizle iletişime geçin.",
      },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (err) {
    console.error(
      "[studio/generate] formData parse error:",
      sanitizeGeminiErrorMessage(err)
    );
    return NextResponse.json(
      { error: "Gönderilen veriler okunamadı." },
      { status: 400 }
    );
  }

  const topic = String(formData.get("topic") ?? "").trim().slice(0, 200);
  const prompt = String(formData.get("prompt") ?? "").trim().slice(0, 1500);
  const pastedText = String(formData.get("pastedText") ?? "")
    .trim()
    .slice(0, 16000);
  const selectedTemplateRaw = String(formData.get("selectedTemplate") ?? "")
    .trim();
  const explicitClassRaw = String(formData.get("classCode") ?? "").trim();
  const explicitDifficultyRaw = String(formData.get("difficulty") ?? "").trim();
  const questionCountRaw = Number(formData.get("questionCount") ?? "10");
  const questionCount = Number.isFinite(questionCountRaw)
    ? Math.max(2, Math.min(20, Math.round(questionCountRaw)))
    : 10;
  const timeLimitRaw = String(formData.get("timeLimitSec") ?? "").trim();
  const timeLimitSec =
    timeLimitRaw === "" || timeLimitRaw === "null" || timeLimitRaw === "0"
      ? null
      : Number.isFinite(Number(timeLimitRaw)) && Number(timeLimitRaw) > 0
        ? Math.min(600, Math.round(Number(timeLimitRaw)))
        : null;
  const useImagesRaw = String(formData.get("useImages") ?? "true").trim();
  const useImages = useImagesRaw !== "false";
  const selectedWords = parseSelectedWords(
    String(formData.get("selectedWords") ?? "")
  );

  const collectedFiles: File[] = [];
  const seenFileKeys = new Set<string>();
  const pushFile = (entry: FormDataEntryValue | null) => {
    if (!(entry instanceof File) || entry.size === 0) return;
    const key = `${entry.name}:${entry.size}:${entry.lastModified}`;
    if (seenFileKeys.has(key)) return;
    seenFileKeys.add(key);
    collectedFiles.push(entry);
  };
  for (const entry of formData.getAll("files")) pushFile(entry);
  pushFile(formData.get("file"));
  const files = collectedFiles.slice(0, MAX_FILES);

  if (
    !topic &&
    !prompt &&
    !pastedText &&
    files.length === 0 &&
    selectedWords.length === 0
  ) {
    return NextResponse.json(
      {
        error:
          "Lütfen bir konu başlığı, açıklama, dosya, metin veya kelime seçimi ekleyin.",
      },
      { status: 400 }
    );
  }

  for (const file of files) {
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `"${file.name}" 10 MB sınırını aşıyor.` },
        { status: 400 }
      );
    }
    if (!getAllowedMime(file)) {
      return NextResponse.json(
        {
          error: `"${file.name}" desteklenmiyor. Word (.docx, .doc), PDF, JPG/PNG/WEBP veya TXT/CSV yükleyin.`,
        },
        { status: 400 }
      );
    }
  }

  const isAuto = !selectedTemplateRaw || selectedTemplateRaw === "auto";
  const selectedPadletType = !isAuto
    ? PADLET_ARCADE_GAME_TYPES.find((t) => t.slug === selectedTemplateRaw) ?? null
    : null;
  const selectedLegacyTemplate =
    !isAuto && !selectedPadletType
      ? getTeacherTemplateBySlug(selectedTemplateRaw)
      : null;
  const forcedSlug = selectedPadletType
    ? String(selectedPadletType.slug)
    : selectedLegacyTemplate
      ? selectedLegacyTemplate.slug
      : null;
  const forcedLabel =
    selectedPadletType?.label ?? selectedLegacyTemplate?.label ?? null;
  const forcedMode: ArcadePackMode | null = forcedSlug
    ? resolveModeForSlug(forcedSlug)
    : null;

  const padletCatalogText = PADLET_ARCADE_GAME_TYPES.filter(
    (t) => t.slug !== "auto"
  )
    .map(
      (t) =>
        `- ${t.slug}: ${t.label} (mode=${t.contentMode}) — ${t.description}`
    )
    .join("\n");

  const requestedDifficulty: "easy" | "medium" | "hard" | null =
    explicitDifficultyRaw === "easy" ||
    explicitDifficultyRaw === "medium" ||
    explicitDifficultyRaw === "hard"
      ? explicitDifficultyRaw
      : inferDifficultyFromPrompt(prompt);

  try {
    const ai = getGeminiClient();
    const contentBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
    > = [];

    for (const file of files) {
      const info = getAllowedMime(file)!;
      if (info.kind === "word") {
        const extracted = await extractWordDocumentText(file, 16_000);
        contentBlocks.push({
          type: "text",
          text: `Eklenen Word belgesi (${file.name}):\n${extracted.text}`,
        });
      } else if (info.kind === "text") {
        const text = await file.text();
        contentBlocks.push({
          type: "text",
          text: `Eklenen metin dosyası (${file.name}):\n${text.slice(0, 12_000)}`,
        });
      } else {
        const buf = await file.arrayBuffer();
        const base64Data = Buffer.from(buf).toString("base64");
        if (info.kind === "document") {
          contentBlocks.push({
            type: "document",
            mime_type: info.mime,
            data: base64Data,
          });
        } else {
          contentBlocks.push({
            type: "image",
            mime_type: info.mime,
            data: base64Data,
          });
        }
      }
    }

    if (pastedText) {
      contentBlocks.push({
        type: "text",
        text: `Öğretmenin eklediği / dosyadan çıkarılan metin:\n${pastedText}`,
      });
    }

    if (selectedWords.length > 0) {
      const listText = selectedWords
        .map(
          (w) =>
            `- ${w.en} = ${w.tr}${w.category ? ` [${w.category}]` : ""}${w.exampleSentence ? ` (Örnek: ${w.exampleSentence})` : ""}`
        )
        .join("\n");
      contentBlocks.push({
        type: "text",
        text: `Öğretmenin kelime havuzundan / kelime defterinden SEÇTİĞİ kelimeler (öncelikle bunları kullan):\n${listText}`,
      });
    }

    contentBlocks.push({
      type: "text",
      text: `Konu başlığı: ${topic || "Belirtilmedi"}
Öğretmenin isteği: ${prompt || "Verilen içerikten 5. sınıf İngilizce dersi için uygun ve eğlenceli bir etkinlik hazırla."}
Hedef soru / kelime sayısı: yaklaşık ${questionCount} (en az 2, en fazla 20).
Zorluk tercihi: ${requestedDifficulty ?? "easy (5. sınıf düzeyine uygun)"}
${
  forcedSlug && forcedMode
    ? `Öğretmenin SEÇTİĞİ oyun türü (bunu AYNEN kullan): suggestedTemplate="${forcedSlug}", mode="${forcedMode}" (${forcedLabel}).`
    : `Öğretmen "Yapay Zekâ Seçsin" dedi. İçeriği analiz edip aşağıdaki 10 oyun türünden EN UYGUN olanını seç:\n${padletCatalogText}`
}

Çıktı kuralları (seçilen mode'a göre ilgili diziyi doldur):
- mode="vocab" (quiz_marathon, matching, word_search, hafiza-kartlari, bilgi-kartlari, balon-patlat, kostebek-yakala):
  "words" dizisine hedef sayı kadar (~${questionCount}) İngilizce-Türkçe çifti ekle ("en", "tr", "category", kısa "example_sentence", "example_sentence_tr"). word_search için kelimeler tek kelime ve mümkünse harf ağırlıklı olsun.
- mode="grammar_fill" (bosluk-doldurma):
  "grammarQuestions" dizisine hedef sayı kadar (~${questionCount}) boşluklu cümle ekle ("sentence" içinde tam olarak "___" olsun, "answer", 4 benzersiz "options", kısa Türkçe "explanation", "grammarTopic").
- mode="true_false" (true_false):
  "trueFalseItems" dizisine hedef sayı kadar (~${questionCount}) dengeli Doğru ve Yanlış İngilizce/Türkçe bilgi ifadesi ekle ("statement", "isTrue": true/false, kısa Türkçe "explanation").
- mode="ordering" (ordering):
  "orderingItems" dizisine en az 2, tercihen ${Math.min(Math.max(3, Math.round(questionCount / 2)), 10)} adet sıralama sorusu ekle. Her soruda "prompt" (Türkçe yönerge), "items" (DOĞRU SIRADAKİ 3-6 kelime veya olay adımı) ve kısa Türkçe "hint" olsun.
- mode="grouping" (grouping):
  "groupingItems" dizisine 2-4 kategori grubu ekle. Her grupta "name" (Türkçe veya İngilizce kısa başlık) ve "words" (o kategoriye ait en az 3, toplamda ~${questionCount} kelime/ifade) olsun.
- mode="crossword" (crossword):
  "crosswordItems" dizisine ${Math.min(Math.max(4, questionCount), 12)} adet tek kelimelik (boşluksuz, sadece İngilizce A-Z harfleri) "answer" ve net Türkçe "clue" (ipucu) ekle. Kelimeler birbirleriyle ortak harf paylaşacak şekilde seçilsin.

Genel kurallar:
- "title": Kısa, anlaşılır başlık (ör. "Sağlık Kelimeleri — Kelime Eşleştirme").
- "topic": Konu başlığı (ör. "Health & Illnesses").
- "difficulty": "${requestedDifficulty ?? "easy"}".
- "targetClass": "${explicitClassRaw === "5A" || explicitClassRaw === "5B" ? explicitClassRaw : "all"}".
- "reason": Öğretmene 1-2 kısa Türkçe cümleyle ne hazırlandığını ve neden bu oyun türünün seçildiğini açıkla.
- "extractedSummary": Eğer dosya/metin/kelime seçimi varsa neler kullanıldığını 1 kısa Türkçe cümleyle özetle.`,
    });

    const systemInstruction =
      "Sen Türkiye'deki 5. sınıf (10-11 yaş, MEB müfredatı) İngilizce öğretmeninin Padlet Arcade tarzı etkinlik oluşturma asistanısın. Yüklenen PDF, Word, fotoğraf ve metinleri dikkatle okur; yalnızca istenen JSON şemasını eksiksiz ve pedagojik açıdan doğru biçimde döndürürsün.";

    const runInteraction = (
      model: string,
      thinkingLevel: "low" | "minimal",
      timeoutMs: number
    ) =>
      withTimeout(
        ai.interactions.create(
          {
            model,
            input: contentBlocks,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: thinkingLevel },
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: STUDIO_GENERATE_SCHEMA,
            },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: timeoutMs }
        ),
        timeoutMs + 2_000
      );

    let interaction;
    try {
      interaction = await runInteraction(DEFAULT_GEMINI_MODEL, "low", 28_000);
    } catch (primaryErr) {
      if (!isGeminiFallbackEligibleError(primaryErr)) {
        throw primaryErr;
      }
      console.warn(
        `[studio/generate] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
        sanitizeGeminiErrorMessage(primaryErr)
      );
      interaction = await runInteraction(
        FALLBACK_GEMINI_MODEL,
        "minimal",
        GEMINI_TIMEOUT_MS - 26_000
      );
    }

    const rawOutputText = extractInteractionText(interaction);
    if (!rawOutputText) {
      console.error("[studio/generate] Empty output returned from Gemini.");
      return NextResponse.json(
        {
          error:
            "Yapay zekâ boş yanıt döndürdü. Lütfen konuyu biraz daha netleştirip tekrar deneyin.",
        },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<RawStudioOutput>(rawOutputText, {});

    const rawSuggested = String(parsed.suggestedTemplate ?? "").trim();
    const resolvedSlug: ArcadeGameTargetSlug = forcedSlug
      ? (forcedSlug as ArcadeGameTargetSlug)
      : AUTO_ALLOWED_SLUGS.has(rawSuggested as ArcadeGameTargetSlug)
        ? (rawSuggested as ArcadeGameTargetSlug)
        : ALL_TEMPLATE_SLUGS.has(rawSuggested as TeacherTemplateSlug)
          ? (rawSuggested as ArcadeGameTargetSlug)
          : "quiz_marathon";

    const resolvedMode: ArcadePackMode = forcedMode ?? resolveModeForSlug(resolvedSlug);

    // Build imageUrl lookup from selectedWords so user's pool images stay attached
    const imageMap = new Map<string, string>();
    if (useImages) {
      for (const sw of selectedWords) {
        if (sw.imageUrl) {
          imageMap.set(sw.en.toLowerCase(), sw.imageUrl);
        }
      }
    }

    const seenWords = new Set<string>();
    const words = (Array.isArray(parsed.words) ? parsed.words : [])
      .map((w, idx) => {
        const en = String(w.en ?? "").trim();
        const tr = String(w.tr ?? "").trim();
        const matchedImg = en ? imageMap.get(en.toLowerCase()) : undefined;
        return {
          id: `ai_w_${idx + 1}`,
          en,
          tr,
          category: String(w.category ?? "").trim() || topic || "Genel",
          example_sentence: String(w.example_sentence ?? "").trim() || undefined,
          example_sentence_tr:
            String(w.example_sentence_tr ?? "").trim() || undefined,
          ...(matchedImg ? { imageUrl: matchedImg } : {}),
        };
      })
      .filter((w) => {
        if (!w.en || !w.tr) return false;
        const key = w.en.toLowerCase();
        if (seenWords.has(key)) return false;
        seenWords.add(key);
        return true;
      })
      .slice(0, 25);

    const grammarQuestions = (
      Array.isArray(parsed.grammarQuestions) ? parsed.grammarQuestions : []
    )
      .map((q, idx) => {
        const sentenceRaw = String(q.sentence ?? "").trim();
        const answer = String(q.answer ?? "").trim();
        const options = Array.from(
          new Set(
            (Array.isArray(q.options) ? q.options : [])
              .map((o) => String(o).trim())
              .filter(Boolean)
          )
        );
        if (answer && !options.some((o) => o.toLowerCase() === answer.toLowerCase())) {
          options.unshift(answer);
        }
        return {
          id: `ai_gq_${idx + 1}`,
          unitSlug: "general",
          grammarTopic: String(q.grammarTopic ?? topic ?? "Grammar").trim() || "Grammar",
          sentence: sentenceRaw.includes("___")
            ? sentenceRaw
            : sentenceRaw.replace(/_+/, "___"),
          options: options.slice(0, 4),
          answer,
          explanation: String(q.explanation ?? "").trim(),
        };
      })
      .filter(
        (q) => q.sentence.length > 0 && q.answer.length > 0 && q.options.length >= 2
      )
      .slice(0, 20);

    const trueFalseItems: TrueFalseItem[] = (
      Array.isArray(parsed.trueFalseItems) ? parsed.trueFalseItems : []
    )
      .map((item, idx) => ({
        id: `ai_tf_${idx + 1}`,
        statement: String(item.statement ?? "").trim(),
        isTrue: Boolean(item.isTrue),
        explanation: String(item.explanation ?? "").trim(),
      }))
      .filter((item) => item.statement.length > 0)
      .slice(0, 20);

    const orderingItems: OrderingItem[] = (
      Array.isArray(parsed.orderingItems) ? parsed.orderingItems : []
    )
      .map((item, idx) => ({
        id: `ai_ord_${idx + 1}`,
        prompt: String(item.prompt ?? "").trim() || "Öğeleri doğru sıraya dizin",
        items: (Array.isArray(item.items) ? item.items : [])
          .map((x) => String(x).trim())
          .filter(Boolean)
          .slice(0, 10),
        hint: String(item.hint ?? "").trim(),
      }))
      .filter((item) => item.items.length >= 2)
      .slice(0, 12);

    const groupingItems: GroupingItem[] = (
      Array.isArray(parsed.groupingItems) ? parsed.groupingItems : []
    )
      .map((item, idx) => ({
        id: `ai_grp_${idx + 1}`,
        name: String(item.name ?? "").trim(),
        words: Array.from(
          new Set(
            (Array.isArray(item.words) ? item.words : [])
              .map((x) => String(x).trim())
              .filter(Boolean)
          )
        ).slice(0, 12),
      }))
      .filter((item) => item.name.length > 0 && item.words.length >= 1)
      .slice(0, 6);

    const seenCw = new Set<string>();
    const crosswordItems: CrosswordItem[] = (
      Array.isArray(parsed.crosswordItems) ? parsed.crosswordItems : []
    )
      .map((item, idx) => ({
        id: `ai_cw_${idx + 1}`,
        answer: String(item.answer ?? "")
          .trim()
          .replace(/[^a-zA-Z]/g, "")
          .toUpperCase(),
        clue: String(item.clue ?? "").trim(),
      }))
      .filter((item) => {
        if (item.answer.length < 2 || !item.clue) return false;
        const key = item.answer.toLowerCase();
        if (seenCw.has(key)) return false;
        seenCw.add(key);
        return true;
      })
      .slice(0, 15);

    // Validate minimum items for the resolved mode
    if (resolvedMode === "grammar_fill" && grammarQuestions.length < 2) {
      return NextResponse.json(
        {
          error:
            "Yeterli boşluk doldurma sorusu üretilemedi. Lütfen konuyu biraz daha detaylandırıp tekrar deneyin.",
        },
        { status: 422 }
      );
    }
    if (resolvedMode === "true_false" && trueFalseItems.length < 2) {
      return NextResponse.json(
        {
          error:
            "Yeterli Doğru / Yanlış ifadesi üretilemedi. Lütfen tekrar deneyin.",
        },
        { status: 422 }
      );
    }
    if (resolvedMode === "ordering" && orderingItems.length < 1) {
      return NextResponse.json(
        {
          error: "Yeterli sıralama sorusu üretilemedi. Lütfen tekrar deneyin.",
        },
        { status: 422 }
      );
    }
    if (resolvedMode === "grouping" && groupingItems.length < 2) {
      return NextResponse.json(
        {
          error:
            "En az 2 kategori grubu üretilemedi. Daha kapsamlı bir konu veya kelime listesi girin.",
        },
        { status: 422 }
      );
    }
    if (resolvedMode === "crossword" && crosswordItems.length < 2) {
      return NextResponse.json(
        {
          error:
            "Bulmaca için yeterli tek kelimelik ifade üretilemedi. Lütfen tekrar deneyin.",
        },
        { status: 422 }
      );
    }
    if (resolvedMode === "vocab" && words.length < 2) {
      return NextResponse.json(
        {
          error:
            "Yeterli İngilizce-Türkçe kelime çıkarılamadı. Daha net bir konu veya dosya ile tekrar deneyin.",
        },
        { status: 422 }
      );
    }

    const difficulty: "easy" | "medium" | "hard" =
      requestedDifficulty ??
      (parsed.difficulty === "medium" || parsed.difficulty === "hard"
        ? parsed.difficulty
        : "easy");

    const targetClass = inferClassFromPrompt(
      prompt,
      explicitClassRaw || String(parsed.targetClass ?? "")
    );

    const padletMeta = PADLET_ARCADE_GAME_TYPES.find((t) => t.slug === resolvedSlug);
    const resolvedTopic = String(parsed.topic ?? "").trim() || topic || "";
    const title =
      String(parsed.title ?? "").trim() ||
      (topic
        ? `${topic} — ${padletMeta?.shortLabel ?? "Etkinlik"}`
        : prompt
          ? prompt.slice(0, 56)
          : `${padletMeta?.label ?? "İngilizce"} Etkinliği`);

    const reason =
      String(parsed.reason ?? "").trim() ||
      `${padletMeta?.label ?? "Seçilen oyun"} türüyle içeriğiniz hazırlandı.`;

    return NextResponse.json({
      title,
      topic: resolvedTopic,
      templateSlug: resolvedSlug,
      gameSlug: resolvedSlug,
      mode: resolvedMode,
      difficulty,
      targetClass,
      reason,
      extractedSummary: String(parsed.extractedSummary ?? "").trim() || undefined,
      options: {
        timeLimitSec,
        useImages,
        questionCount,
      },
      words: resolvedMode === "vocab" ? words : [],
      grammarQuestions: resolvedMode === "grammar_fill" ? grammarQuestions : [],
      trueFalseItems: resolvedMode === "true_false" ? trueFalseItems : [],
      orderingItems: resolvedMode === "ordering" ? orderingItems : [],
      groupingItems: resolvedMode === "grouping" ? groupingItems : [],
      crosswordItems: resolvedMode === "crossword" ? crosswordItems : [],
      fileCount: files.length,
    });
  } catch (err) {
    if (err instanceof WordDocumentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[studio/generate] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
