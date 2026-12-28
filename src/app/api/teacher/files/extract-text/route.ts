import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  WORD_MAX_BYTES,
  WordDocumentError,
  extractWordDocumentText,
  isWordFile,
} from "@/lib/files/word-document";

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
      { error: "Lütfen bir Word (.docx / .doc) veya metin (.txt / .csv) dosyası seçin." },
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

  return NextResponse.json(
    {
      error: `"${file.name}" desteklenmiyor. Lütfen Word (.docx / .doc) veya TXT/CSV dosyası yükleyin.`,
    },
    { status: 400 }
  );
}
