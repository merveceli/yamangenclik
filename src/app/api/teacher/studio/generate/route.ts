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
  ALL_TEMPLATE_SLUGS,
  TEACHER_STUDIO_TEMPLATES,
  getTeacherTemplateBySlug,
  type TeacherTemplateSlug,
} from "@/lib/games/teacher-studio-templates";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;
const GEMINI_TIMEOUT_MS = 48_000;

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
    suggestedTemplate: { type: "string" },
    mode: { type: "string", enum: ["vocab", "grammar_fill"] },
    difficulty: { type: "string", enum: ["easy", "medium", "hard"] },
    targetClass: { type: "string", enum: ["all", "5A", "5B"] },
    reason: { type: "string" },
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
  },
  required: [
    "title",
    "suggestedTemplate",
    "mode",
    "difficulty",
    "targetClass",
    "reason",
    "words",
    "grammarQuestions",
  ],
} as const;

interface RawStudioOutput {
  title?: string;
  suggestedTemplate?: string;
  mode?: string;
  difficulty?: string;
  targetClass?: string;
  reason?: string;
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

function inferClassFromPrompt(
  prompt: string,
  explicit: string
): "all" | "5A" | "5B" {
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

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[studio/generate] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      {
        error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin.",
      },
      { status: 500 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (err) {
    console.error("[studio/generate] formData parse error:", sanitizeGeminiErrorMessage(err));
    return NextResponse.json(
      { error: "Gönderilen veriler okunamadı." },
      { status: 400 }
    );
  }

  const prompt = String(formData.get("prompt") ?? "").trim().slice(0, 1200);
  const pastedText = String(formData.get("pastedText") ?? "")
    .trim()
    .slice(0, 16000);
  const selectedTemplateRaw = String(formData.get("selectedTemplate") ?? "")
    .trim();
  const explicitClassRaw = String(formData.get("classCode") ?? "").trim();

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

  if (!prompt && !pastedText && files.length === 0) {
    return NextResponse.json(
      {
        error:
          "Lütfen bir konu/komut yazın, dosya yükleyin veya metin yapıştırın.",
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

  const selectedTemplate = getTeacherTemplateBySlug(selectedTemplateRaw);
  const templateListSummary = TEACHER_STUDIO_TEMPLATES.map(
    (t) => `- ${t.slug}: ${t.label} (${t.categoryLabel}, mode=${t.contentMode})`
  ).join("\n");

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
        text: `Öğretmenin yapıştırdığı metin / bağlantı notu:\n${pastedText}`,
      });
    }

    contentBlocks.push({
      type: "text",
      text: `Öğretmenin isteği: ${prompt || "Eklenen içerikten 5. sınıf için uygun bir İngilizce etkinlik hazırla."}
${
  selectedTemplate
    ? `Öğretmenin SEÇTİĞİ şablon (bunu koru): ${selectedTemplate.slug} (${selectedTemplate.label}, mode=${selectedTemplate.contentMode})`
    : `Uygun şablonu aşağıdaki listeden seç:\n${templateListSummary}`
}

Görev:
1. Eklenen dosya (Word/PDF/fotoğraf/metin) varsa içindeki İngilizce kelimeleri/soruları eksiksiz çıkar; yoksa öğretmenin konusuna uygun 5. sınıf (10-11 yaş, MEB müfredatı) düzeyinde 8-12 kaliteli kelime veya soru üret.
2. "mode" alanı "grammar_fill" ise (ör. şablon "bosluk-doldurma" ise ya da istek grammar/boşluk doldurma sorusuysa) en az 6 adet boşluklu cümle (___ içeren) ve 3-4 şıklı soru üret ("grammarQuestions"). "words" dizisini boş bırakabilirsin.
3. "mode" alanı "vocab" ise "words" dizisine en az 6, en fazla 15 adet İngilizce-Türkçe kelime çifti ("en", "tr", "category", kısa "example_sentence", "example_sentence_tr") ekle. "grammarQuestions" dizisini boş bırak.
4. "title": Kısa, net Türkçe/İngilizce etkinlik başlığı (ör. "Unit 5 Health – Kolay Eşleştirme").
5. "difficulty": "easy" | "medium" | "hard".
6. "targetClass": "5A" | "5B" | "all".
7. "reason": Öğretmene 1 kısa Türkçe cümleyle ne hazırlandığını ve neden bu şablonun seçildiğini açıkla.`,
    });

    const systemInstruction =
      "Sen Türkiye'deki 5. sınıf İngilizce öğretmeninin içerik oluşturma stüdyosu asistanısın. Yüklenen fotoğraf, PDF ve Word belgelerini dikkatle okur; yalnızca istenen JSON şemasını döndürürsün.";

    const runInteraction = (model: string, thinkingLevel: "low" | "minimal", timeoutMs: number) =>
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
      interaction = await runInteraction(DEFAULT_GEMINI_MODEL, "low", 26_000);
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
            "Yapay zeka boş yanıt döndürdü (502). Lütfen komutu biraz daha netleştirip tekrar deneyin.",
        },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<RawStudioOutput>(rawOutputText, {});

    const rawSuggested = String(parsed.suggestedTemplate ?? "").trim();
    const resolvedSlug: TeacherTemplateSlug = selectedTemplate
      ? selectedTemplate.slug
      : ALL_TEMPLATE_SLUGS.has(rawSuggested as TeacherTemplateSlug)
        ? (rawSuggested as TeacherTemplateSlug)
        : "matching";

    const resolvedMeta = getTeacherTemplateBySlug(resolvedSlug)!;
    const isGrammar =
      resolvedMeta.contentMode === "grammar_fill" ||
      (!selectedTemplate && parsed.mode === "grammar_fill");

    const seenWords = new Set<string>();
    const words = (Array.isArray(parsed.words) ? parsed.words : [])
      .map((w, idx) => ({
        id: `ai_w_${idx + 1}`,
        en: String(w.en ?? "").trim(),
        tr: String(w.tr ?? "").trim(),
        category: String(w.category ?? "").trim() || "Genel",
        example_sentence: String(w.example_sentence ?? "").trim() || undefined,
        example_sentence_tr:
          String(w.example_sentence_tr ?? "").trim() || undefined,
      }))
      .filter((w) => {
        if (!w.en || !w.tr) return false;
        const key = w.en.toLowerCase();
        if (seenWords.has(key)) return false;
        seenWords.add(key);
        return true;
      })
      .slice(0, 20);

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
          grammarTopic: String(q.grammarTopic ?? "Grammar").trim() || "Grammar",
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
      .slice(0, 15);

    if (isGrammar && grammarQuestions.length < 2) {
      return NextResponse.json(
        {
          error:
            "Yeterli boşluk doldurma sorusu çıkarılamadı. Lütfen komutu biraz daha detaylandırın veya örnek ekleyin.",
        },
        { status: 422 }
      );
    }

    if (!isGrammar && words.length < 2) {
      return NextResponse.json(
        {
          error:
            "Yeterli İngilizce-Türkçe kelime çıkarılamadı. Daha net bir konu veya dosya ile tekrar deneyin.",
        },
        { status: 422 }
      );
    }

    const inferredDiff = inferDifficultyFromPrompt(prompt);
    const difficulty: "easy" | "medium" | "hard" =
      inferredDiff ??
      (parsed.difficulty === "medium" || parsed.difficulty === "hard"
        ? parsed.difficulty
        : "easy");

    const targetClass = inferClassFromPrompt(
      prompt,
      explicitClassRaw || String(parsed.targetClass ?? "")
    );

    const title =
      String(parsed.title ?? "").trim() ||
      (prompt ? prompt.slice(0, 56) : `${resolvedMeta.label} Etkinliği`);

    const reason =
      String(parsed.reason ?? "").trim() ||
      `${resolvedMeta.label} şablonu ile içeriğiniz hazırlandı.`;

    return NextResponse.json({
      title,
      templateSlug: isGrammar ? "bosluk-doldurma" : resolvedSlug,
      mode: isGrammar ? "grammar_fill" : "vocab",
      difficulty,
      targetClass,
      reason,
      words,
      grammarQuestions,
      fileCount: files.length,
    });
  } catch (err) {
    if (err instanceof WordDocumentError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    console.error("[studio/generate] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
