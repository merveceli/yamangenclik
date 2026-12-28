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

export const runtime = "nodejs";
export const maxDuration = 60;

export interface GeneratedQuizQuestion {
  type: "multiple_choice" | "fill_blank" | "translation" | "matching" | string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
}

const QUIZ_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      type: { type: "string" },
      question: { type: "string" },
      options: { type: "array", items: { type: "string" } },
      answer: { type: "string" },
      explanation: { type: "string" },
    },
    required: ["type", "question", "options", "answer", "explanation"],
  },
} as const;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[generate-quiz] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      { error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin." },
      { status: 500 }
    );
  }

  let body: {
    content?: string;
    prompt?: string;
    questionCount?: number;
    type?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz JSON gövdesi." },
      { status: 400 }
    );
  }

  const content = String(body.content ?? "").trim();
  const prompt = String(body.prompt ?? "").trim();

  if (!content && !prompt) {
    return NextResponse.json(
      { error: "Lütfen en az bir talimat (konu/soru isteği) veya kaynak metin girin." },
      { status: 400 }
    );
  }

  const questionCount = Math.min(Math.max(Number(body.questionCount ?? 10), 1), 30);
  const type = String(body.type ?? "Karma sınav").trim();
  const finalPrompt =
    prompt || `Bu metinden 5. sınıf İngilizce seviyesine uygun ${questionCount} soruluk ${type} hazırla.`;

  const geminiPrompt = `Genel soru türü tercihi: ${type}
Önerilen soru sayısı: ${questionCount} (öğretmen talimatında farklı sayı/dağılım belirtilmişse TALİMATA birebir uy)
Öğretmen talimatı: ${finalPrompt}

${
  content
    ? `Kaynak Metin:\n${content.slice(0, 10000)}`
    : "Kaynak metin verilmedi. Soruları öğretmenin talimatındaki konulara göre 5. sınıf İngilizce müfredatına uygun olarak sıfırdan üret."
}

Kurallar:
- Öğretmenin belirttiği konulara, soru sayılarına ve karma soru türlerine birebir uy.
- "type": "multiple_choice" | "fill_blank" | "translation" | "matching"
- "question": Soru metni
- "options": Çoktan seçmeli sorularda 4 adet seçenek dizisi; boşluk doldurma, çeviri veya klasik sorularda boş dizi []
- "answer": Doğru cevap
- "explanation": Kısa Türkçe açıklama`;

  try {
    const ai = getGeminiClient();
    const baseParams = {
      input: geminiPrompt,
      system_instruction:
        "Sen 5. sınıf İngilizce öğretmenine yardımcı olan uzman bir ölçme-değerlendirme asistanısın. Yalnızca geçerli JSON dizisi döndür.",
      response_format: {
        type: "text" as const,
        mime_type: "application/json" as const,
        schema: QUIZ_SCHEMA,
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
        `[generate-quiz] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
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

    const rawText = extractInteractionText(interaction);
    if (!rawText) {
      return NextResponse.json(
        { error: "AI boş yanıt döndürdü (502). Lütfen farklı bir metinle deneyin." },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<unknown[]>(rawText, []);
    const list = Array.isArray(parsed) ? parsed : [];
    const questions: GeneratedQuizQuestion[] = list
      .map((raw) => {
        const item = (raw ?? {}) as Record<string, unknown>;
        const options = Array.isArray(item.options)
          ? item.options.map((o: unknown) => String(o ?? "").trim()).filter(Boolean)
          : [];
        const qType =
          String(item.type ?? "").trim() ||
          (options.length > 0 ? "multiple_choice" : "fill_blank");
        return {
          type: qType,
          question: String(item.question ?? "").trim(),
          options,
          answer: String(item.answer ?? "").trim(),
          explanation: String(item.explanation ?? "").trim(),
        };
      })
      .filter((q) => q.question.length > 0 && q.answer.length > 0);

    return NextResponse.json({ questions });
  } catch (err) {
    console.error("[generate-quiz] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
