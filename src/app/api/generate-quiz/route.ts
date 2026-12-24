import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";

export interface GeneratedQuizQuestion {
  type: "multiple_choice" | "fill_blank" | "translation" | "matching" | string;
  question: string;
  options: string[];
  answer: string;
  explanation: string;
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Sunucuda GEMINI_API_KEY ortam değişkeni tanımlı değil." },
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

  const geminiPrompt = `Sen 5. sınıf İngilizce öğretmenine yardımcı olan uzman bir ölçme-değerlendirme asistanısın.
Genel soru türü tercihi: ${type}
Önerilen soru sayısı: ${questionCount} (öğretmen talimatında farklı sayı/dağılım belirtilmişse TALİMATA birebir uy)
Öğretmen talimatı: ${finalPrompt}

${
  content
    ? `Kaynak Metin:\n${content.slice(0, 10000)}`
    : "Kaynak metin verilmedi. Soruları öğretmenin talimatındaki konulara göre 5. sınıf İngilizce müfredatına uygun olarak sıfırdan üret."
}

Kurallar:
- Öğretmenin belirttiği konulara, soru sayılarına ve karma soru türlerine birebir uy.
- SADECE geçerli bir JSON dizisi döndür.
- Her eleman tam olarak şu alanları içersin:
  - "type": "multiple_choice" | "fill_blank" | "translation" | "matching"
  - "question": Soru metni
  - "options": Çoktan seçmeli sorularda 4 adet seçenek dizisi; boşluk doldurma, çeviri veya klasik sorularda boş dizi []
  - "answer": Doğru cevap
  - "explanation": Kısa Türkçe açıklama`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;
  const payload = JSON.stringify({
    contents: [{ parts: [{ text: geminiPrompt }] }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.3,
    },
  });

  try {
    let res: Response | null = null;
    for (let attempt = 0; attempt <= 2; attempt++) {
      res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: payload,
      });
      if ((res.status === 503 || res.status === 429) && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      const status = res?.status ?? 500;
      const errText = res ? await res.text() : "Yanıt alınamadı";
      return NextResponse.json(
        {
          error: `Gemini API hatası (${status}): ${errText.slice(0, 200)}`,
        },
        { status: status >= 400 && status < 600 ? status : 500 }
      );
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "AI boş yanıt döndürdü. Lütfen farklı bir metinle deneyin." },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed) ? parsed : [];
    const questions: GeneratedQuizQuestion[] = list
      .map((item) => {
        const options = Array.isArray(item?.options)
          ? item.options.map((o: unknown) => String(o ?? "").trim()).filter(Boolean)
          : [];
        const qType =
          String(item?.type ?? "").trim() ||
          (options.length > 0 ? "multiple_choice" : "fill_blank");
        return {
          type: qType,
          question: String(item?.question ?? "").trim(),
          options,
          answer: String(item?.answer ?? "").trim(),
          explanation: String(item?.explanation ?? "").trim(),
        };
      })
      .filter((q) => q.question.length > 0 && q.answer.length > 0);

    return NextResponse.json({ questions });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isTimeout
          ? "AI isteği zaman aşımına uğradı (30 sn). Daha kısa bir metinle tekrar deneyin."
          : "AI yanıtı işlenirken hata oluştu.",
      },
      { status: isTimeout ? 504 : 500 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
