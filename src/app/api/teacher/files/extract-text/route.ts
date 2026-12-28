import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  WORD_MAX_BYTES,
  WordDocumentError,
  extractWordDocumentText,
  isWordFile,
} from "@/lib/files/word-document";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  GEMINI_SINGLE_ATTEMPT_OPTIONS,
  extractInteractionText,
  formatGeminiError,
  getGeminiClient,
  isGeminiConfigured,
  isGeminiFallbackEligibleError,
  sanitizeGeminiErrorMessage,
} from "@/lib/ai/genai";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (err) {
    console.error("[files/extract-text] formData error:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: "Dosya verisi okunamadı." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Lütfen bir PDF, Word (.docx / .doc), görsel veya metin (.txt / .csv) dosyası seçin." },
      { status: 400 }
    );
  }

  if (file.size > WORD_MAX_BYTES) {
    return NextResponse.json(
      { error: `"${file.name}" 10 MB sınırını aşıyor.` },
      { status: 400 }
    );
  }

  const nameLower = file.name.toLowerCase();
  const mimeLower = (file.type || "").toLowerCase();
  const isPlainText =
    mimeLower.startsWith("text/") ||
    nameLower.endsWith(".txt") ||
    nameLower.endsWith(".csv");
  const isPdf = mimeLower === "application/pdf" || nameLower.endsWith(".pdf");
  const isImage =
    mimeLower.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(nameLower);

  if (isWordFile(file)) {
    try {
      const result = await extractWordDocumentText(file);
      return NextResponse.json({
        text: result.text,
        truncated: result.truncated,
        filename: file.name,
        format: result.format,
      });
    } catch (err) {
      if (err instanceof WordDocumentError) {
        return NextResponse.json(
          { error: err.message },
          { status: err.status }
        );
      }
      console.error("[files/extract-text] Word extraction error:", err instanceof Error ? err.message : err);
      return NextResponse.json(
        { error: "Word dosyası işlenirken beklenmeyen bir hata oluştu." },
        { status: 400 }
      );
    }
  }

  if (isPlainText) {
    try {
      const raw = await file.text();
      const cleaned = raw.replace(/\u0000/g, "").trim();
      const truncated = cleaned.length > 24_000;
      const text = truncated ? cleaned.slice(0, 24_000).trim() : cleaned;
      if (!text) {
        return NextResponse.json(
          { error: `"${file.name}" dosyası boş.` },
          { status: 400 }
        );
      }
      return NextResponse.json({
        text,
        truncated,
        filename: file.name,
        format: "txt",
      });
    } catch {
      return NextResponse.json(
        { error: "Metin dosyası okunamadı." },
        { status: 400 }
      );
    }
  }

  if (isPdf || isImage) {
    if (!isGeminiConfigured()) {
      return NextResponse.json(
        {
          error:
            "PDF ve görsel içerik okumak için GEMINI_API_KEY tanımlı olmalıdır.",
        },
        { status: 500 }
      );
    }

    const resolvedMime = isPdf
      ? "application/pdf"
      : mimeLower.startsWith("image/")
        ? mimeLower
        : nameLower.endsWith(".png")
          ? "image/png"
          : nameLower.endsWith(".webp")
            ? "image/webp"
            : nameLower.endsWith(".heic")
              ? "image/heic"
              : nameLower.endsWith(".heif")
                ? "image/heif"
                : "image/jpeg";

    try {
      const buf = await file.arrayBuffer();
      const base64Data = Buffer.from(buf).toString("base64");
      const ai = getGeminiClient();

      const block = isPdf
        ? ({ type: "document", mime_type: resolvedMime, data: base64Data } as const)
        : ({ type: "image", mime_type: resolvedMime, data: base64Data } as const);

      const promptText =
        "Bu belgedeki/görseldeki tüm okunabilir İngilizce ve Türkçe kelimeleri, cümleleri, başlıkları ve soruları eksiksiz ve temiz düz metin olarak çıkar. Yalnızca belgede gördüğün metni döndür, ek yorum yapma.";

      let interaction;
      try {
        interaction = await ai.interactions.create(
          {
            model: DEFAULT_GEMINI_MODEL,
            input: [block, { type: "text", text: promptText }],
            generation_config: { thinking_level: "minimal" },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 28_000 }
        );
      } catch (primaryErr) {
        if (!isGeminiFallbackEligibleError(primaryErr)) throw primaryErr;
        interaction = await ai.interactions.create(
          {
            model: FALLBACK_GEMINI_MODEL,
            input: [block, { type: "text", text: promptText }],
            generation_config: { thinking_level: "minimal" },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 22_000 }
        );
      }

      const rawExtracted = extractInteractionText(interaction);
      if (!rawExtracted) {
        return NextResponse.json(
          {
            error: `"${file.name}" içinden okunabilir metin çıkarılamadı. Daha net bir dosya deneyin.`,
          },
          { status: 422 }
        );
      }

      const truncated = rawExtracted.length > 24_000;
      const text = truncated ? rawExtracted.slice(0, 24_000).trim() : rawExtracted.trim();

      return NextResponse.json({
        text,
        truncated,
        filename: file.name,
        format: isPdf ? "pdf" : "image",
      });
    } catch (err) {
      console.error(
        "[files/extract-text] PDF/Image extraction error:",
        sanitizeGeminiErrorMessage(err)
      );
      const formatted = formatGeminiError(err);
      return NextResponse.json(
        { error: formatted.message },
        { status: formatted.status }
      );
    }
  }

  return NextResponse.json(
    {
      error: `"${file.name}" desteklenmiyor. Lütfen PDF, Word (.docx / .doc), görsel (JPG/PNG/WEBP) veya TXT/CSV dosyası yükleyin.`,
    },
    { status: 400 }
  );
}
