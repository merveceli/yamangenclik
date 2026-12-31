import mammoth from "mammoth";

export const WORD_MAX_BYTES = 10 * 1024 * 1024;
const MAX_TEXT_LENGTH = 24_000;

export class WordDocumentError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "WordDocumentError";
    this.status = status;
  }
}

export function isWordFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const mime = (file.type || "").toLowerCase();
  return (
    name.endsWith(".docx") ||
    name.endsWith(".doc") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime === "application/msword"
  );
}

export async function extractWordDocumentText(file: File): Promise<{
  text: string;
  truncated: boolean;
  format: "docx" | "doc";
}> {
  if (file.size === 0) {
    throw new WordDocumentError(`"${file.name}" dosyası boş.`, 400);
  }
  if (file.size > WORD_MAX_BYTES) {
    throw new WordDocumentError(`"${file.name}" 10 MB sınırını aşıyor.`, 400);
  }

  const name = file.name.toLowerCase();
  const isDocx =
    name.endsWith(".docx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const buffer = Buffer.from(await file.arrayBuffer());

  let rawText = "";
  let format: "docx" | "doc" = isDocx ? "docx" : "doc";

  try {
    if (isDocx) {
      const result = await mammoth.extractRawText({ buffer });
      rawText = result.value || "";
    } else {
      const WordExtractorModule = await import("word-extractor");
      const WordExtractorCtor =
        (WordExtractorModule.default ?? WordExtractorModule) as new () => {
          extract: (buf: Buffer) => Promise<{ getBody: () => string }>;
        };
      const extractor = new WordExtractorCtor();
      const doc = await extractor.extract(buffer);
      rawText = doc.getBody() || "";
      format = "doc";
    }
  } catch {
    throw new WordDocumentError(
      `"${file.name}" dosyası okunamadı. Dosyanın geçerli bir Word belgesi olduğundan emin olun.`,
      422
    );
  }

  const cleaned = rawText.replace(/\u0000/g, "").replace(/\r\n/g, "\n").trim();
  if (!cleaned) {
    throw new WordDocumentError(`"${file.name}" içinde okunabilir metin bulunamadı.`, 422);
  }

  const truncated = cleaned.length > MAX_TEXT_LENGTH;
  return {
    text: truncated ? cleaned.slice(0, MAX_TEXT_LENGTH).trim() : cleaned,
    truncated,
    format,
  };
}
