import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  GEMINI_SINGLE_ATTEMPT_OPTIONS,
  extractInteractionText,
  getGeminiClient,
  isGeminiFallbackEligibleError,
  parseJsonResponse,
  sanitizeGeminiErrorMessage,
} from "@/lib/ai/genai";

export interface EnrichWordInput {
  english: string;
  turkish?: string | null;
}

export interface EnrichedWordOutput {
  english: string;
  turkish: string;
  phonetic: string;
  example_sentence: string;
  example_sentence_tr: string;
  memory_tip: string;
  difficulty: 1 | 2 | 3;
}

export const WORD_LIST_JSON_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      english: { type: "string" },
      turkish: { type: "string" },
      phonetic: { type: "string" },
      example_sentence: { type: "string" },
      example_sentence_tr: { type: "string" },
      memory_tip: { type: "string" },
      difficulty: { type: "integer" },
    },
    required: [
      "english",
      "turkish",
      "phonetic",
      "example_sentence",
      "example_sentence_tr",
      "memory_tip",
      "difficulty",
    ],
  },
} as const;

export function normalizeEnrichedWords(
  items: unknown
): EnrichedWordOutput[] {
  const list = Array.isArray(items) ? items : [];
  const seen = new Set<string>();
  const out: EnrichedWordOutput[] = [];

  for (const raw of list) {
    const item = (raw ?? {}) as Partial<EnrichedWordOutput>;
    const english = String(item.english ?? "").trim();
    if (!english) continue;

    const key = english.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const diff = Number(item.difficulty);
    out.push({
      english,
      turkish: String(item.turkish ?? "").trim(),
      phonetic: String(item.phonetic ?? "").trim(),
      example_sentence: String(item.example_sentence ?? "").trim(),
      example_sentence_tr: String(item.example_sentence_tr ?? "").trim(),
      memory_tip: String(item.memory_tip ?? "").trim(),
      difficulty: diff === 2 || diff === 3 ? diff : 1,
    });
  }

  return out;
}

export async function enrichWordsWithGemini(
  words: EnrichWordInput[]
): Promise<EnrichedWordOutput[]> {
  if (words.length === 0) return [];

  const ai = getGeminiClient();
  const prompt = `Aşağıdaki İngilizce kelimeleri 5. sınıf (10-11 yaş) Türk öğrenciler için zenginleştir.
Her kelime için:
- "english": İngilizce kelime (düzeltilmiş yazım, küçük harf; özel isim veya kalıp ise doğal hali)
- "turkish": 5. sınıf seviyesine uygun en yaygın Türkçe anlamı (öğretmen zaten anlam verdiyse onu koru veya iyileştir)
- "phonetic": Kolay okunan fonetik veya Türkçe okunuş ipucu (ör. /ˈlaɪ.brer.i/)
- "example_sentence": Kısa ve doğal bir İngilizce örnek cümle
- "example_sentence_tr": Örnek cümlenin Türkçe çevirisi
- "memory_tip": Öğrencinin kolay hatırlaması için eğlenceli Türkçe hafıza ipucu
- "difficulty": 1 (kolay), 2 (orta) veya 3 (zor)

Kelimeler:
${JSON.stringify(words)}`;

  const baseParams = {
    input: prompt,
    system_instruction:
      "Sen Türkiye'deki 5. sınıf öğrencilerine İngilizce öğreten deneyimli bir öğretmensin. Sadece istenen JSON dizisini üret.",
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
      `[gemini-words] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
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
    throw new Error("Yapay zeka boş yanıt döndürdü (502).");
  }

  const parsed = parseJsonResponse<EnrichedWordOutput[]>(rawText, []);
  return normalizeEnrichedWords(parsed);
}
