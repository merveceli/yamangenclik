import mammoth from "mammoth";
import WordExtractor from "word-extractor";

export const WORD_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const WORD_MAX_TEXT_CHARS = 24_000;

export const WORD_EXTENSIONS = [".docx", ".doc"] as const;

export const WORD_MIME_TYPES = new Set([
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/vnd.ms-word",
]);

export const WORD_ACCEPT_ATTR =
  ".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword";

export function isWordFileName(name: string): boolean {
  const lower = (name || "").toLowerCase().trim();
  return lower.endsWith(".docx") || lower.endsWith(".doc");
}

export function isWordFile(file: Pick<File, "name" | "type">): boolean {
  const mime = (file.type || "").toLowerCase().trim();
  if (WORD_MIME_TYPES.has(mime)) return true;
  if (isWordFileName(file.name)) {
    return (
      !mime ||
      mime === "application/octet-stream" ||
      mime === "application/zip" ||
      mime === "application/x-zip-compressed" ||
      WORD_MIME_TYPES.has(mime)
    );
  }
  return false;
}

function isZipSignature(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  return (
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) ||
      (buf[2] === 0x05 && buf[3] === 0x06) ||
      (buf[2] === 0x07 && buf[3] === 0x08))
  );
}

function isOle2Signature(buf: Buffer): boolean {
  if (buf.length < 8) return false;
  return (
    buf[0] === 0xd0 &&
    buf[1] === 0xcf &&
    buf[2] === 0x11 &&
    buf[3] === 0xe0 &&
    buf[4] === 0xa1 &&
    buf[5] === 0xb1 &&
    buf[6] === 0x1a &&
    buf[7] === 0xe1
  );
}

function normalizeExtractedText(raw: string, maxChars = WORD_MAX_TEXT_CHARS): string {
  const cleaned = raw
    .replace(/\u0000/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleaned.length <= maxChars) return cleaned;
  return cleaned.slice(0, maxChars).trim();
}

export interface WordExtractResult {
  text: string;
  truncated: boolean;
  format: "docx" | "doc";
}

export class WordDocumentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "WordDocumentError";
    this.status = status;
  }
}

export async function extractWordDocumentText(
  file: File,
  maxChars = WORD_MAX_TEXT_CHARS
): Promise<WordExtractResult> {
  if (!file || file.size === 0) {
    throw new WordDocumentError("Seçilen Word dosyası boş.", 400);
  }
  if (file.size > WORD_MAX_BYTES) {
    throw new WordDocumentError(
      `"${file.name}" 10 MB dosya boyutu sınırını aşıyor.`,
      400
    );
  }
  if (!isWordFile(file)) {
    throw new WordDocumentError(
      `"${file.name}" geçerli bir Word belgesi değil (.docx veya .doc yükleyin).`,
      400
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const isDocx = isZipSignature(buffer);
  const isDoc = isOle2Signature(buffer);

  if (!isDocx && !isDoc) {
    throw new WordDocumentError(
      `"${file.name}" geçerli bir .docx veya .doc Word dosyası olarak doğrulanamadı. Dosyayı Microsoft Word'den .docx olarak tekrar kaydedip deneyin.`,
      400
    );
  }

  let rawText = "";
  let format: "docx" | "doc" = isDocx ? "docx" : "doc";

  try {
    if (isDocx) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value ?? "";
    } else {
      const extractor = new WordExtractor();
      const doc = await extractor.extract(buffer);
      const body = doc.getBody() ?? "";
      const textboxes = doc.getTextboxes?.({ includeHeadersAndFooters: false }) ?? "";
      rawText = [body, textboxes].filter(Boolean).join("\n");
      format = "doc";
    }
  } catch {
    throw new WordDocumentError(
      `"${file.name}" okunamadı. Dosya şifre korumalı veya bozuk olabilir.`,
      400
    );
  }

  const truncated = rawText.length > maxChars;
  const text = normalizeExtractedText(rawText, maxChars);

  if (!text) {
    throw new WordDocumentError(
      `"${file.name}" içinde okunabilir metin bulunamadı. Yalnızca taranmış görsel içeriyorsa PDF veya fotoğraf olarak yükleyebilirsiniz.`,
      400
    );
  }

  return { text, truncated, format };
}
