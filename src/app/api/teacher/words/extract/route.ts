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
  WORD_LIST_JSON_SCHEMA,
  normalizeEnrichedWords,
  type EnrichedWordOutput,
} from "@/lib/ai/gemini-words";
import {
  WordDocumentError,
  extractWordDocumentText,
  isWordFile,
} from "@/lib/files/word-document";

export interface ExtractedWord {
  english: string;
  turkish: string;
  phonetic?: string;
  example_sentence?: string;
  example_sentence_tr?: string;
  memory_tip?: string;
  difficulty?: 1 | 2 | 3;
}

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_BYTES = 10 * 1024 * 1024;
const MAX_FILES = 5;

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

function getAllowedMime(file: File): { kind: "text" | "word" | "image" | "document"; mime: string } | null {
  const mime = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();

  if (isWordFile(file)) {
    return {
      kind: "word",
      mime: name.endsWith(".doc")
        ? "application/msword"
        : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }
  if (mime.startsWith("text/") || name.endsWith(".txt") || name.endsWith(".csv")) {
    return { kind: "text", mime: "text/plain" };
  }
  if (mime === "application/pdf" || name.endsWith(".pdf")) {
    return { kind: "document", mime: "application/pdf" };
  }
  if (
    mime.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name)
  ) {
    const resolved = mime.startsWith("image/")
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
    return { kind: "image", mime: resolved };
  }
  return null;
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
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

  const collected: File[] = [];
  for (const entry of formData.getAll("files")) {
    if (entry instanceof File && entry.size > 0) collected.push(entry);
  }
  const singleFile = formData.get("file");
  if (singleFile instanceof File && singleFile.size > 0) {
    collected.push(singleFile);
  }

  if (collected.length === 0) {
    return NextResponse.json(
      { error: "Lütfen en az bir fotoğraf, PDF, Word (.docx/.doc) veya metin dosyası seçin." },
      { status: 400 }
    );
  }

  const files = collected.slice(0, MAX_FILES);
  const customNote = String(formData.get("note") ?? "").trim().slice(0, 400);

  for (const file of files) {
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: `"${file.name}" 10 MB sınırını aşıyor.` },
        { status: 400 }
      );
    }
    if (!getAllowedMime(file)) {
      return NextResponse.json(
        {
          error: `"${file.name}" desteklenmiyor. Fotoğraf (JPG, PNG, WEBP), PDF, Word (.docx, .doc) veya TXT/CSV yükleyin.`,
        },
        { status: 400 }
      );
    }
  }

  // Fast path: only plain text/CSV files
  const allText = files.every((f) => getAllowedMime(f)?.kind === "text");
  if (allText) {
    const words: ExtractedWord[] = [];
    const seen = new Set<string>();
    for (const f of files) {
      const text = await f.text();
      for (const row of parsePlainTextLines(text)) {
        const key = row.english.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          words.push(row);
        }
      }
    }
    return NextResponse.json({ words, fileCount: files.length });
  }

  // Multimodal AI path (supports multiple textbook photos / PDF pages at once)
  if (!isGeminiConfigured()) {
    console.error("[words/extract] GEMINI_API_KEY tanımlı değil.");
    return NextResponse.json(
      { error: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin." },
      { status: 500 }
    );
  }

  try {
    const ai = getGeminiClient();
    const contentBlocks: Array<
      | { type: "text"; text: string }
      | { type: "image"; mime_type: string; data: string }
      | { type: "document"; mime_type: string; data: string }
    > = [];

    for (const file of files) {
      const info = getAllowedMime(file)!;
      if (info.kind === "word") {
        const extractedWord = await extractWordDocumentText(file, 16_000);
        contentBlocks.push({
          type: "text",
          text: `Word belgesi içeriği (${file.name}):\n${extractedWord.text}`,
        });
      } else if (info.kind === "text") {
        const text = await file.text();
        contentBlocks.push({
          type: "text",
          text: `Ek metin dosyası (${file.name}):\n${text.slice(0, 12000)}`,
        });
      } else {
        const buf = await file.arrayBuffer();
        const base64Data = Buffer.from(buf).toString("base64");
        if (info.kind === "document") {
          contentBlocks.push({
            type: "document",
            mime_type: info.mime,
            data: base64Data,
          });
        } else {
          contentBlocks.push({
            type: "image",
            mime_type: info.mime,
            data: base64Data,
          });
        }
      }
    }

    contentBlocks.push({
      type: "text",
      text: `Verilen görsel/PDF/Word/metin içeriklerindeki TÜM önemli İngilizce kelimeleri ve ifadeleri (el yazısı, defter, ders kitabı, Word belgesi veya tahta fotoğrafı dahil) dikkatlice oku.
Tekrarlanan kelimeleri birleştir. 5. sınıf (10-11 yaş) öğrencileri için her kelimeye şu alanları üret:
- "english": İngilizce kelime veya kısa kalıp (doğru yazımlı)
- "turkish": En uygun Türkçe anlamı (belgede varsa onu temel al)
- "phonetic": Okunuş ipucu (ör. /ˈlaɪ.brer.i/)
- "example_sentence": Kısa ve doğal İngilizce örnek cümle
- "example_sentence_tr": Örnek cümlenin Türkçe çevirisi
- "memory_tip": Akılda kalıcı kısa Türkçe hafıza ipucu
- "difficulty": 1 (kolay), 2 (orta), 3 (zor)
${customNote ? `\nÖğretmenin ek notu: ${customNote}` : ""}`,
    });

    const baseParams = {
      input: contentBlocks,
      system_instruction:
        "Sen Türkiye'deki 5. sınıf İngilizce öğretmeninin OCR ve müfredat asistanısın. Görsel, PDF ve Word belgelerinden eksiksiz kelime çıkarır, yalnızca istenen JSON dizisini döndürürsün.",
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
        `[words/extract] Primary model (${DEFAULT_GEMINI_MODEL}) failed, trying fallback (${FALLBACK_GEMINI_MODEL}):`,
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

    const parsed = parseJsonResponse<EnrichedWordOutput[]>(rawOutputText, []);
    const cleaned = normalizeEnrichedWords(parsed);

    return NextResponse.json({
      words: cleaned,
      fileCount: files.length,
    });
  } catch (err) {
    if (err instanceof WordDocumentError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status }
      );
    }
    console.error("[words/extract] error:", sanitizeGeminiErrorMessage(err));
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
