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
import {
  WordDocumentError,
  extractWordDocumentText,
  isWordFile,
} from "@/lib/files/word-document";

export interface ExtractedStudentRow {
  schoolNumber: string;
  firstName: string;
  lastName: string;
  className: string;
  gender: string;
}

const STUDENT_LIST_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    properties: {
      schoolNumber: { type: "string" },
      firstName: { type: "string" },
      lastName: { type: "string" },
      className: { type: "string" },
      gender: { type: "string" },
    },
    required: ["schoolNumber", "firstName", "lastName", "className", "gender"],
  },
} as const;

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!isGeminiConfigured()) {
    console.error("[students/ai-extract] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      { error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin." },
      { status: 500 }
    );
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
  const defaultClass = String(formData.get("defaultClass") ?? "").trim();
  const defaultGender = String(formData.get("defaultGender") ?? "").trim();

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Lütfen bir sınıf listesi fotoğrafı, PDF veya Word (.docx/.doc) dosyası seçin." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Dosya boyutu en fazla 10 MB olabilir." },
      { status: 400 }
    );
  }

  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();
  const isWord = isWordFile(file);
  const isPdf = mime === "application/pdf" || name.endsWith(".pdf");
  const isImage =
    mime.startsWith("image/") || /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name);

  if (!isWord && !isPdf && !isImage) {
    return NextResponse.json(
      { error: "Lütfen JPG, PNG, WEBP fotoğrafı, PDF veya Word (.docx, .doc) yükleyin." },
      { status: 400 }
    );
  }

  try {
    const ai = getGeminiClient();
    const promptText = `Bu sınıf listesi veya yoklama belgesindeki tüm öğrencileri oku.
Her öğrenci için şu JSON alanlarını çıkar:
- "schoolNumber": Okul numarası (sadece rakam/kod, yoksa boş bırakma — sıra numarasını kullan)
- "firstName": Öğrencinin adı (BÜYÜK HARF, Türkçe karakterleri koru)
- "lastName": Öğrencinin soyadı (BÜYÜK HARF, Türkçe karakterleri koru)
- "className": Belgede varsa şube (ör. 5A veya 5B), yoksa "${defaultClass}"
- "gender": Belgede varsa "Kız" veya "Erkek", yoksa "${defaultGender}"`;

    let inputBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
    >;

    if (isWord) {
      const extractedWord = await extractWordDocumentText(file, 20_000);
      inputBlocks = [
        {
          type: "text",
          text: `Word belgesi öğrenci listesi (${file.name}):\n${extractedWord.text}`,
        },
        { type: "text", text: promptText },
      ];
    } else {
      const buf = await file.arrayBuffer();
      const base64Data = Buffer.from(buf).toString("base64");
      const resolvedMime = isPdf
        ? "application/pdf"
        : mime.startsWith("image/")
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
      inputBlocks = [
        isPdf
          ? { type: "document", mime_type: resolvedMime, data: base64Data }
          : { type: "image", mime_type: resolvedMime, data: base64Data },
        { type: "text", text: promptText },
      ];
    }

    const baseParams = {
      input: inputBlocks,
      system_instruction:
        "Sen bir okul öğrenci işleri OCR asistanısın. Tablo, Word belgesi, e-Okul çıktısı veya el yazısı yoklama fotoğraflarından öğrenci listesini eksiksiz çıkarır ve yalnızca JSON dizisi döndürürsün.",
      response_format: {
        type: "text" as const,
        mime_type: "application/json" as const,
        schema: STUDENT_LIST_SCHEMA,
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
        `[students/ai-extract] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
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

    const rawOutputText = extractInteractionText(interaction);
    if (!rawOutputText) {
      return NextResponse.json(
        { error: "Yapay zeka boş yanıt döndürdü (502). Lütfen daha net bir dosya ile tekrar deneyin." },
        { status: 502 }
      );
    }

    const parsed = parseJsonResponse<ExtractedStudentRow[]>(rawOutputText, []);

    const students = (Array.isArray(parsed) ? parsed : [])
      .map((s) => ({
        schoolNumber: String(s?.schoolNumber ?? "").trim(),
        firstName: String(s?.firstName ?? "")
          .trim()
          .toLocaleUpperCase("tr-TR"),
        lastName: String(s?.lastName ?? "")
          .trim()
          .toLocaleUpperCase("tr-TR"),
        className: String(s?.className ?? defaultClass).trim() || defaultClass,
        gender: String(s?.gender ?? defaultGender).trim() || defaultGender,
      }))
      .filter((s) => s.schoolNumber && s.firstName && s.lastName);

    return NextResponse.json({ students });
  } catch (err) {
    if (err instanceof WordDocumentError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    console.error("[students/ai-extract] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
