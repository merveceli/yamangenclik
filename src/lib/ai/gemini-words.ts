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

export async function enrichWordsWithGemini(
  words: EnrichWordInput[]
): Promise<EnrichedWordOutput[]> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY tanımlı değil. Lütfen .env.local dosyasına ekleyin."
    );
  }

  if (words.length === 0) return [];

  const prompt = `Sen 5. sınıf (10-11 yaş) Türk öğrencilere İngilizce öğreten uzman bir öğretmensin.
Aşağıdaki İngilizce kelimeler için JSON dizisi döndür.
Her eleman şu alanlara sahip olmalı:
- "english": İngilizce kelime (küçük harf, düzeltilmiş yazım)
- "turkish": En yaygın ve 5. sınıf seviyesine uygun Türkçe anlamı (eğer kullanıcı zaten Türkçe verdiyse onu koru veya iyileştir)
- "phonetic": Fonetik okunuş (ör. /ˈæp.əl/)
- "example_sentence": 5. sınıf seviyesinde kısa, doğal bir İngilizce örnek cümle
- "example_sentence_tr": Örnek cümlenin Türkçe çevirisi
- "memory_tip": Öğrencinin kelimeyi kolay hatırlaması için kısa, eğlenceli bir Türkçe hafıza tekniği / ipucu
- "difficulty": 1 (kolay), 2 (orta) veya 3 (zor)

Kelimeler:
${JSON.stringify(words)}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.4,
        },
      }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API hatası (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error("Gemini API boş yanıt döndürdü.");
  }

  const parsed = JSON.parse(rawText) as EnrichedWordOutput[];
  return parsed.map((item) => ({
    english: String(item.english ?? "").trim(),
    turkish: String(item.turkish ?? "").trim(),
    phonetic: String(item.phonetic ?? "").trim(),
    example_sentence: String(item.example_sentence ?? "").trim(),
    example_sentence_tr: String(item.example_sentence_tr ?? "").trim(),
    memory_tip: String(item.memory_tip ?? "").trim(),
    difficulty: item.difficulty === 2 || item.difficulty === 3 ? item.difficulty : 1,
  }));
}
