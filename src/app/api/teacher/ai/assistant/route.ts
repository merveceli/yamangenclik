import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

export const runtime = "nodejs";
export const maxDuration = 60;

const WORKSHEET_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    instructions: { type: "string" },
    questions: {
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
    },
  },
  required: ["title", "instructions", "questions"],
} as const;

const STORY_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    levelNote: { type: "string" },
    storyEnglish: { type: "string" },
    summaryTurkish: { type: "string" },
    targetWords: {
      type: "array",
      items: {
        type: "object",
        properties: {
          english: { type: "string" },
          turkish: { type: "string" },
        },
        required: ["english", "turkish"],
      },
    },
    questions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          answer: { type: "string" },
        },
        required: ["question", "answer"],
      },
    },
    classroomActivity: { type: "string" },
  },
  required: [
    "title",
    "levelNote",
    "storyEnglish",
    "summaryTurkish",
    "targetWords",
    "questions",
    "classroomActivity",
  ],
} as const;

const INSIGHTS_SCHEMA = {
  type: "object",
  properties: {
    headline: { type: "string" },
    summary: { type: "string" },
    strengths: { type: "array", items: { type: "string" } },
    focusAreas: { type: "array", items: { type: "string" } },
    actionPlan: { type: "array", items: { type: "string" } },
    warmUpIdea: { type: "string" },
  },
  required: [
    "headline",
    "summary",
    "strengths",
    "focusAreas",
    "actionPlan",
    "warmUpIdea",
  ],
} as const;

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[ai/assistant] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      {
        error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin.",
      },
      { status: 500 }
    );
  }

  const contentType = request.headers.get("content-type") || "";
  let mode = "";
  let topic = "";
  let text = "";
  let questionType = "karma";
  let questionCount = 10;
  let storyFormat = "hikaye";
  let unitId = "";
  let uploadedFile: File | null = null;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch (err) {
      console.error("[ai/assistant] formData parse error:", sanitizeGeminiErrorMessage(err));
      return NextResponse.json(
        { error: "Gönderilen dosya verisi okunamadı." },
        { status: 400 }
      );
    }
    mode = String(formData.get("mode") ?? "");
    topic = String(formData.get("topic") ?? "").trim();
    text = String(formData.get("text") ?? "").trim();
    questionType = String(formData.get("questionType") ?? "karma").trim();
    questionCount = Math.min(Math.max(Number(formData.get("questionCount") ?? 10), 3), 25);
    storyFormat = String(formData.get("storyFormat") ?? "hikaye").trim();
    unitId = String(formData.get("unitId") ?? "").trim();
    const f = formData.get("file");
    if (f instanceof File && f.size > 0) {
      if (f.size > MAX_BYTES) {
        return NextResponse.json(
          { error: "Dosya boyutu en fazla 10 MB olabilir." },
          { status: 400 }
        );
      }
      uploadedFile = f;
    }
  } else {
    try {
      const body = await request.json();
      mode = String(body.mode ?? "");
      topic = String(body.topic ?? "").trim();
      text = String(body.text ?? "").trim();
      questionType = String(body.questionType ?? "karma").trim();
      questionCount = Math.min(Math.max(Number(body.questionCount ?? 10), 3), 25);
      storyFormat = String(body.storyFormat ?? "hikaye").trim();
      unitId = String(body.unitId ?? "").trim();
    } catch {
      return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
    }
  }

  const supabase = await createSupabaseServerClient();

  try {
    const ai = getGeminiClient();

    const runWithFallback = async (
      params: Parameters<typeof ai.interactions.create>[0]
    ) => {
      try {
        return await ai.interactions.create(
          { ...params, model: DEFAULT_GEMINI_MODEL, store: false },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 26_000 }
        );
      } catch (primaryErr) {
        if (!isGeminiFallbackEligibleError(primaryErr)) {
          throw primaryErr;
        }
        console.warn(
          `[ai/assistant] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
          sanitizeGeminiErrorMessage(primaryErr)
        );
        return await ai.interactions.create(
          {
            ...params,
            model: FALLBACK_GEMINI_MODEL,
            generation_config: { thinking_level: "minimal" },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 22_000 }
        );
      }
    };

    if (mode === "worksheet") {
      let unitWordsText = "";
      if (unitId) {
        const { data: words } = await supabase
          .from("words")
          .select("english, turkish")
          .eq("school_id", teacher.school_id)
          .eq("unit_id", unitId)
          .eq("status", "approved")
          .limit(35);
        if (words && words.length > 0) {
          unitWordsText = words
            .map((w) => `${w.english} (${w.turkish})`)
            .join(", ");
        }
      }

      if (!topic && !text && !unitWordsText && !uploadedFile) {
        return NextResponse.json(
          {
            error:
              "Lütfen bir konu yazın, ünite seçin, metin yapıştırın veya fotoğraf/PDF/Word dosyası yükleyin.",
          },
          { status: 400 }
        );
      }

      const blocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
        | { type: "document"; mime_type: string; data: string }
      > = [];

      if (uploadedFile) {
        const mime = (uploadedFile.type || "").toLowerCase();
        const name = uploadedFile.name.toLowerCase();
        const isWord = isWordFile(uploadedFile);
        const isPdf = mime === "application/pdf" || name.endsWith(".pdf");
        const isImage =
          mime.startsWith("image/") ||
          /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name);

        if (!isWord && !isPdf && !isImage) {
          return NextResponse.json(
            {
              error:
                "Desteklenmeyen dosya türü. Fotoğraf (JPG, PNG, WEBP), PDF veya Word (.docx, .doc) yükleyin.",
            },
            { status: 400 }
          );
        }

        if (isWord) {
          const extractedWord = await extractWordDocumentText(uploadedFile, 16_000);
          blocks.push({
            type: "text",
            text: `Word belgesi içeriği (${uploadedFile.name}):\n${extractedWord.text}`,
          });
        } else {
          const buf = await uploadedFile.arrayBuffer();
          const base64Data = Buffer.from(buf).toString("base64");
          if (isPdf) {
            blocks.push({
              type: "document",
              mime_type: "application/pdf",
              data: base64Data,
            });
          } else {
            const resolvedMime = mime.startsWith("image/")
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
            blocks.push({
              type: "image",
              mime_type: resolvedMime,
              data: base64Data,
            });
          }
        }
      }

      blocks.push({
        type: "text",
        text: `5. sınıf (10-11 yaş) İngilizce öğrencileri için yazdırılabilir, cevap anahtarlı bir çalışma kağıdı / mini sınav hazırla.
Soru sayısı: ${questionCount}
Soru tipi tercihi: ${questionType} ("karma" ise çoktan seçmeli, boşluk doldurma ve İngilizce-Türkçe çeviri karışık olsun)
${topic ? `Konu / Talimat: ${topic}` : ""}
${unitWordsText ? `Ünite Kelimeleri: ${unitWordsText}` : ""}
${text ? `Kaynak Metin:\n${text.slice(0, 8000)}` : ""}
${
  uploadedFile
    ? "Yukarıdaki ders kitabı/defter görselindeki, PDF'deki veya Word belgesindeki içerikleri ve kelimeleri temel al."
    : ""
}

Her soru için:
- "type": "multiple_choice" | "fill_blank" | "translation"
- "question": Net soru metni (boşluk doldurmada _____ kullan)
- "options": Çoktan seçmelide tam 4 şık; diğerlerinde boş dizi []
- "answer": Doğru cevap
- "explanation": Kısa Türkçe çözüm açıklaması`,
      });

      const interaction = await runWithFallback({
        model: DEFAULT_GEMINI_MODEL,
        input: blocks,
        system_instruction:
          "Sen Türkiye'deki 5. sınıf İngilizce öğretmeninin ölçme-değerlendirme asistanısın. Pedagojik olarak doğru, yaşa uygun sorular üretirsin.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: WORKSHEET_SCHEMA,
        },
        store: false,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        return NextResponse.json(
          { error: "Yapay zeka boş yanıt döndürdü (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      const worksheet = parseJsonResponse(rawText, null);
      if (!worksheet) {
        return NextResponse.json(
          { error: "Çalışma kağıdı yanıtı işlenemedi (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      return NextResponse.json({ worksheet });
    }

    if (mode === "story") {
      let unitWords: Array<{ english: string; turkish: string }> = [];
      if (unitId) {
        const { data: words } = await supabase
          .from("words")
          .select("english, turkish")
          .eq("school_id", teacher.school_id)
          .eq("unit_id", unitId)
          .eq("status", "approved")
          .limit(15);
        unitWords = words ?? [];
      }

      let storyDocText = "";
      if (uploadedFile) {
        if (isWordFile(uploadedFile)) {
          const extractedWord = await extractWordDocumentText(uploadedFile, 12_000);
          storyDocText = extractedWord.text;
        } else {
          const name = uploadedFile.name.toLowerCase();
          const mime = (uploadedFile.type || "").toLowerCase();
          if (
            mime.startsWith("text/") ||
            name.endsWith(".txt") ||
            name.endsWith(".csv")
          ) {
            storyDocText = (await uploadedFile.text()).slice(0, 12_000);
          } else {
            return NextResponse.json(
              {
                error:
                  "Hikaye / diyalog için Word (.docx, .doc) veya TXT/CSV dosyası yükleyin.",
              },
              { status: 400 }
            );
          }
        }
      }

      if (!topic && !text && !storyDocText && unitWords.length === 0) {
        return NextResponse.json(
          { error: "Lütfen bir konu yazın, kelimeler girin, Word dosyası yükleyin veya bir ünite seçin." },
          { status: 400 }
        );
      }

      const formatLabel =
        storyFormat === "diyalog"
          ? "iki veya üç arkadaş arasında eğlenceli bir diyalog"
          : "kısa, eğlenceli ve pozitif bir hikaye";

      const interaction = await runWithFallback({
        model: DEFAULT_GEMINI_MODEL,
        input: `5. sınıf (A1 seviye, 10-11 yaş) İngilizce öğrencileri için ${formatLabel} yaz.
${topic ? `Tema/Konu: ${topic}` : ""}
${
  unitWords.length > 0
    ? `Kullanılacak hedef kelimeler: ${unitWords
        .map((w) => `${w.english} (${w.turkish})`)
        .join(", ")}`
    : ""
}
${text ? `Öğretmenin ek kelimeleri / notları: ${text.slice(0, 3000)}` : ""}
${storyDocText ? `Eklenen Word/metin belgesi içeriği (buradaki kelimeleri/konuyu kullan):\n${storyDocText}` : ""}

Çıktı alanları:
- "title": İlgi çekici İngilizce başlık
- "levelNote": Kısa Türkçe seviye ve kazanım notu
- "storyEnglish": 120-200 kelimelik anlaşılır İngilizce metin (paragraflı veya konuşmalı)
- "summaryTurkish": Öğrenciler için 2-3 cümlelik Türkçe özet
- "targetWords": Metinde geçen önemli hedef kelimeler ve Türkçe anlamları
- "questions": Metinle ilgili 3-4 kısa İngilizce okuduğunu anlama sorusu ve cevapları
- "classroomActivity": Derste 5-10 dakikada uygulanabilecek yaratıcı Türkçe etkinlik önerisi`,
        system_instruction:
          "Sen ilköğretim 5. sınıf İngilizce ders materyali üreten yaratıcı bir eğitimcisin.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: STORY_SCHEMA,
        },
        store: false,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        return NextResponse.json(
          { error: "Yapay zeka boş yanıt döndürdü (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      const story = parseJsonResponse(rawText, null);
      if (!story) {
        return NextResponse.json(
          { error: "Hikaye/diyalog yanıtı işlenemedi (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      return NextResponse.json({ story });
    }

    if (mode === "class_insights") {
      const [{ data: students }, { data: progress }, { data: gameSessions }, { data: classes }] =
        await Promise.all([
          supabase
            .from("students")
            .select("id, class_id, class_name, first_name, last_name, total_points, stars")
            .eq("school_id", teacher.school_id)
            .eq("is_active", true),
          supabase
            .from("student_word_progress")
            .select("student_id, mastery_level, correct_count, wrong_count, needs_review, words(english, turkish)")
            .order("wrong_count", { ascending: false })
            .limit(120),
          supabase
            .from("game_sessions")
            .select("student_id, mode, correct_count, wrong_count")
            .limit(200),
          supabase
            .from("classes")
            .select("id, name, label")
            .eq("school_id", teacher.school_id),
        ]);

      const studentIds = new Set((students ?? []).map((s) => s.id));
      const schoolProgress = (progress ?? []).filter((p) =>
        studentIds.has(p.student_id)
      );
      const schoolGames = (gameSessions ?? []).filter((g) =>
        studentIds.has(g.student_id)
      );

      const hardWordsMap = new Map<string, number>();
      for (const p of schoolProgress) {
        const w = Array.isArray(p.words) ? p.words[0] : p.words;
        if (!w?.english) continue;
        if (p.wrong_count > 0 || p.needs_review) {
          const key = `${w.english} (${w.turkish ?? ""})`;
          hardWordsMap.set(key, (hardWordsMap.get(key) ?? 0) + (p.wrong_count || 1));
        }
      }
      const hardestWords = [...hardWordsMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([word, errors]) => ({ word, errors }));

      const classSummaries = (classes ?? []).map((c) => {
        const members = (students ?? []).filter((s) => s.class_id === c.id);
        const totalPts = members.reduce((sum, s) => sum + Number(s.total_points ?? 0), 0);
        const avgPts = members.length > 0 ? Math.round(totalPts / members.length) : 0;
        const inactive = members.filter((s) => Number(s.total_points ?? 0) === 0).length;
        return {
          name: c.name,
          studentCount: members.length,
          totalPoints: totalPts,
          averagePoints: avgPts,
          inactiveCount: inactive,
        };
      });

      const totalCorrect = schoolGames.reduce((s, g) => s + Number(g.correct_count ?? 0), 0);
      const totalWrong = schoolGames.reduce((s, g) => s + Number(g.wrong_count ?? 0), 0);
      const accuracy =
        totalCorrect + totalWrong > 0
          ? Math.round((totalCorrect / (totalCorrect + totalWrong)) * 100)
          : 0;

      const snapshot = {
        totalStudents: (students ?? []).length,
        totalGamesPlayed: schoolGames.length,
        accuracyPercent: accuracy,
        classSummaries,
        hardestWords,
        teacherQuestion: topic || undefined,
      };

      const interaction = await runWithFallback({
        model: DEFAULT_GEMINI_MODEL,
        input: `Aşağıdaki gerçek sınıf verilerini inceleyerek İngilizce öğretmenine Türkçe, somut ve motive edici bir sınıf analiz raporu hazırla. Öğrenci adları verilmediğinden genel ve sınıf bazlı öneriler sun.

Veri Özeti:
${JSON.stringify(snapshot, null, 2)}`,
        system_instruction:
          "Sen ilköğretim İngilizce eğitiminde uzman bir veri ve pedagoji danışmanısın. Sadece veriye dayalı, uygulanabilir ve sıcak bir Türkçe rapor üret.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: INSIGHTS_SCHEMA,
        },
        store: false,
      });

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        return NextResponse.json(
          { error: "Yapay zeka boş analiz yanıtı döndürdü (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      const insights = parseJsonResponse(rawText, null);
      if (!insights) {
        return NextResponse.json(
          { error: "Sınıf analizi yanıtı işlenemedi (502). Lütfen tekrar deneyin." },
          { status: 502 }
        );
      }
      return NextResponse.json({
        insights,
        stats: {
          totalStudents: snapshot.totalStudents,
          totalGamesPlayed: snapshot.totalGamesPlayed,
          accuracyPercent: snapshot.accuracyPercent,
          hardestWords,
          classSummaries,
        },
      });
    }

    return NextResponse.json(
      { error: "Geçersiz yapay zeka modu." },
      { status: 400 }
    );
  } catch (err) {
    if (err instanceof WordDocumentError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    console.error("[ai/assistant] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
