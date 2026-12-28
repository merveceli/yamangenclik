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

interface GeneratedPair {
  english: string;
  turkish: string;
}

const PAIRS_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      english: { type: "string" },
      turkish: { type: "string" },
    },
    required: ["english", "turkish"],
  },
} as const;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[activities/ai-generate] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      { error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin." },
      { status: 500 }
    );
  }

  let body: { sourceText?: string; prompt?: string; assignmentType?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }

  const sourceText = (body.sourceText ?? "").trim();
  const userPrompt = (body.prompt ?? "Bu metinden 10 soruluk kelime listesi hazırla.").trim();

  if (!sourceText) {
    return NextResponse.json(
      { error: "Lütfen metin veya belge içeriği girin." },
      { status: 400 }
    );
  }

  const promptText = `Ödev türü: ${body.assignmentType ?? "Çoktan seçmeli test"}
Öğretmen isteği: ${userPrompt}

Aşağıdaki metinden İngilizce-Türkçe kelime/kalıp veya soru-cevap çiftleri çıkar.
- "english": İngilizce kelime veya soru ifadesi
- "turkish": Türkçe karşılığı veya doğru cevap

Metin:
${sourceText.slice(0, 8000)}`;

  try {
    const ai = getGeminiClient();
    const baseParams = {
      input: promptText,
      system_instruction:
        "Sen 5. sınıf İngilizce öğretmenine yardımcı olan bir asistansın. Yalnızca geçerli JSON dizisi döndür.",
      response_format: {
        type: "text" as const,
        mime_type: "application/json" as const,
        schema: PAIRS_SCHEMA,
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
        { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 24_000 }
      );
    } catch (primaryErr) {
      if (!isGeminiFallbackEligibleError(primaryErr)) {
        throw primaryErr;
      }
      console.warn(
        `[activities/ai-generate] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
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
        { error: "Yapay zeka boş yanıt döndürdü (502)." },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<GeneratedPair[]>(rawText, []);
    const items = (Array.isArray(parsed) ? parsed : [])
      .map((item) => ({
        english: String(item?.english ?? "").trim(),
        turkish: String(item?.turkish ?? "").trim(),
      }))
      .filter((item) => item.english.length > 0 && item.turkish.length > 0);

    return NextResponse.json({ items });
  } catch (err) {
    console.error("[activities/ai-generate] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
