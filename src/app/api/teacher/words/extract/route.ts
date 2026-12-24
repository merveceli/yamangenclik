import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";

export interface ExtractedWord {
  english: string;
  turkish: string;
  phonetic?: string;
  example_sentence?: string;
  memory_tip?: string;
}

function parsePlainTextLines(text: string): ExtractedWord[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/\s*[-–=|,;\t]\s*/);
      return {
        english: (parts[0] ?? "").trim(),
        turkish: (parts[1] ?? "").trim(),
      };
    })
    .filter((item) => item.english.length > 0);
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Dosya verisi okunamadı." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Lütfen bir fotoğraf, PDF veya metin dosyası seçin." },
      { status: 400 }
    );
  }

  const MAX_BYTES = 10 * 1024 * 1024;
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Dosya boyutu en fazla 10 MB olabilir." },
      { status: 400 }
    );
  }

  const mimeType = file.type || "application/octet-stream";
  const fileName = file.name.toLowerCase();

  // Plain text / CSV files can be parsed directly without Gemini
  if (
    mimeType.startsWith("text/") ||
    fileName.endsWith(".txt") ||
    fileName.endsWith(".csv")
  ) {
    const text = await file.text();
    const words = parsePlainTextLines(text);
    return NextResponse.json({ words });
  }

  // Image or PDF -> Gemini 2.5 Flash multimodal extraction
  const isImage = mimeType.startsWith("image/");
  const isPdf = mimeType === "application/pdf" || fileName.endsWith(".pdf");

  if (!isImage && !isPdf) {
    return NextResponse.json(
      {
        error:
          "Desteklenen formatlar: Fotoğraf (JPG, PNG, WEBP), PDF veya TXT/CSV.",
      },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Fotoğraf veya PDF okumak için .env.local dosyasında GEMINI_API_KEY tanımlı olmalıdır.",
      },
      { status: 400 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const base64Data = Buffer.from(arrayBuffer).toString("base64");
  const resolvedMime = isPdf ? "application/pdf" : mimeType;

  const prompt = `Sen 5. sınıf İngilizce öğretmenine yardımcı olan bir asistansın.
Bu görsel veya PDF belgesindeki tüm İngilizce kelimeleri/kalıpları ve varsa Türkçe anlamlarını oku.
Sadece geçerli bir JSON dizisi döndür. Her eleman şu alanlara sahip olsun:
- "english": İngilizce kelime veya kalıp (küçük harf)
- "turkish": Türkçe anlamı (belgede yoksa 5. sınıf seviyesine uygun Türkçe karşılığını yaz)
- "phonetic": Türkçe okunuşu (ör. "lay-brı-ri")
- "example_sentence": Kısa bir 5. sınıf İngilizce örnek cümle
- "memory_tip": Kısa bir Türkçe hatırlatma ipucu`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inlineData: {
                    mimeType: resolvedMime,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.2,
          },
        }),
      }
    );
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout
          ? "AI dosya okuma zaman aşımına uğradı (25 sn). Daha küçük veya net bir dosya deneyin."
          : "AI servisine ulaşılamadı. Bağlantınızı ve GEMINI_API_KEY ayarını kontrol edin.",
      },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!res.ok) {
    const errText = await res.text();
    return NextResponse.json(
      {
        error: `AI dosya okuma hatası (${res.status}): ${errText.slice(0, 180)}`,
      },
      { status: 500 }
    );
  }

  const data = await res.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return NextResponse.json(
      { error: "Dosyadan kelime çıkarılamadı." },
      { status: 422 }
    );
  }

  try {
    const parsed = JSON.parse(rawText) as ExtractedWord[];
    const cleaned = parsed
      .map((item) => ({
        english: String(item.english ?? "").trim(),
        turkish: String(item.turkish ?? "").trim(),
        phonetic: String(item.phonetic ?? "").trim(),
        example_sentence: String(item.example_sentence ?? "").trim(),
        memory_tip: String(item.memory_tip ?? "").trim(),
      }))
      .filter((item) => item.english.length > 0);

    return NextResponse.json({ words: cleaned });
  } catch {
    return NextResponse.json(
      { error: "AI yanıtı ayrıştırılamadı." },
      { status: 500 }
    );
  }
}
