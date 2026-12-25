import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  DEFAULT_GEMINI_MODEL,
  formatGeminiError,
  getGeminiClient,
  parseJsonResponse,
  withGeminiRetry,
} from "@/lib/ai/genai";
import {
  WORD_LIST_JSON_SCHEMA,
  normalizeEnrichedWords,
  type EnrichedWordOutput,
} from "@/lib/ai/gemini-words";

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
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
    const interaction = await withGeminiRetry(() =>
      ai.interactions.create({
        model: DEFAULT_GEMINI_MODEL,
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
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: WORD_LIST_JSON_SCHEMA,
        },
        store: false,
      })
    );

    const parsed = parseJsonResponse<EnrichedWordOutput[]>(
      interaction.output_text,
      []
    );
    const words = normalizeEnrichedWords(parsed);

    return NextResponse.json({ words });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
