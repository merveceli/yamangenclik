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
  WORD_LIST_JSON_SCHEMA,
  normalizeEnrichedWords,
  type EnrichedWordOutput,
} from "@/lib/ai/gemini-words";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[words/ai-generate-topic] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      { error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin." },
      { status: 500 }
    );
  }

  let body: {
    topic?: string;
    count?: number;
    difficulty?: string;
    existingWords?: string[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const topic = String(body.topic ?? "").trim();
  if (!topic) {
    return NextResponse.json(
      { error: "Lütfen bir konu veya ünite adı yazın." },
      { status: 400 }
    );
  }

  const count = Math.min(Math.max(Number(body.count ?? 12), 3), 25);
  const difficulty = String(body.difficulty ?? "mixed").trim();
  const existing = Array.isArray(body.existingWords)
    ? body.existingWords.slice(0, 80).filter((x) => typeof x === "string")
    : [];

  const diffHint =
    difficulty === "easy"
      ? "Ağırlıklı olarak temel/kolay (difficulty: 1) kelimeler seç."
      : difficulty === "hard"
        ? "Biraz daha zorlayıcı ve kalıp içeren (difficulty: 2 veya 3) kelimeler seç."
        : "Kolay, orta ve birkaç zor kelimeyi dengeli dağıt.";

  try {
    const ai = getGeminiClient();
    const baseParams = {
      input: `5. sınıf (MEB İngilizce müfredatına uygun, 10-11 yaş) öğrencileri için "${topic}" konusu/ünitesi kapsamında tam ${count} adet faydalı İngilizce kelime veya kısa kalıp üret.
${diffHint}
${
  existing.length > 0
    ? `Mümkünse şu mevcut kelimeleri TEKRARLAMA: ${existing.join(", ")}`
    : ""
}

Her eleman için şu alanları doldur:
- "english": İngilizce kelime veya kısa kalıp
- "turkish": Net ve doğru Türkçe anlamı
- "phonetic": Okunuş ipucu (ör. /ˈlaɪ.brer.i/)
- "example_sentence": Kısa, doğal İngilizce örnek cümle
- "example_sentence_tr": Örnek cümlenin Türkçe çevirisi
- "memory_tip": Öğrencinin kolay hatırlaması için eğlenceli Türkçe hafıza ipucu
- "difficulty": 1 (kolay), 2 (orta) veya 3 (zor)`,
      system_instruction:
        "Sen Türkiye'deki 5. sınıf İngilizce müfredatına hakim uzman bir öğretmensin. Sadece istenen JSON dizisini üret.",
      response_format: {
        type: "text" as const,
        mime_type: "application/json" as const,
        schema: WORD_LIST_JSON_SCHEMA,
      },
      store: false,
    };

    let interaction;
    try {
      interaction = await ai.interactions.create(
        {
          ...baseParams,
          model: DEFAULT_GEMINI_MODEL,
          generation_config: { thinking_level: "low" },
        },
        { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 26_000 }
      );
    } catch (primaryErr) {
      if (!isGeminiFallbackEligibleError(primaryErr)) {
        throw primaryErr;
      }
      console.warn(
        `[words/ai-generate-topic] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
        sanitizeGeminiErrorMessage(primaryErr)
      );
      interaction = await ai.interactions.create(
        {
          ...baseParams,
          model: FALLBACK_GEMINI_MODEL,
          generation_config: { thinking_level: "minimal" },
        },
        { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 22_000 }
      );
    }

    const rawOutputText = extractInteractionText(interaction);
    if (!rawOutputText) {
      return NextResponse.json(
        { error: "Yapay zeka boş yanıt döndürdü (502). Lütfen tekrar deneyin." },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<EnrichedWordOutput[]>(rawOutputText, []);
    const words = normalizeEnrichedWords(parsed);

    return NextResponse.json({ words });
  } catch (err) {
    console.error("[words/ai-generate-topic] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
