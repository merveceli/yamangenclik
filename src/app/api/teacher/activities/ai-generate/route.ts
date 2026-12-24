import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";

interface GeneratedPair {
  english: string;
  turkish: string;
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY ortam değişkeni tanımlı değil." },
      { status: 400 }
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

  const systemPrompt = `Sen 5. sınıf İngilizce öğretmenine yardımcı olan bir asistansın.
Ödev türü: ${body.assignmentType ?? "Çoktan seçmeli test"}
Öğretmen isteği: ${userPrompt}

Aşağıdaki metinden İngilizce-Türkçe kelime/kalıp veya soru-cevap çiftleri çıkar.
SADECE geçerli bir JSON dizisi döndür. Her eleman şu alanlara sahip olsun:
- "english": İngilizce kelime veya soru ifadesi
- "turkish": Türkçe karşılığı veya doğru cevap

Metin:
${sourceText.slice(0, 8000)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: systemPrompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.3,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: `AI hata (${res.status}): ${errText.slice(0, 180)}` },
        { status: 500 }
      );
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "AI yanıtı boş döndü." },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(rawText) as GeneratedPair[];
    const items = (Array.isArray(parsed) ? parsed : [])
      .map((item) => ({
        english: String(item.english ?? "").trim(),
        turkish: String(item.turkish ?? "").trim(),
      }))
      .filter((item) => item.english.length > 0 && item.turkish.length > 0);

    return NextResponse.json({ items });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout
          ? "AI isteği zaman aşımına uğradı. Daha kısa bir metinle tekrar deneyin."
          : "AI yanıtı işlenemedi.",
      },
      { status: isTimeout ? 504 : 500 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
