import mammoth from "mammoth";
import WordExtractor from "word-extractor";
import * as XLSX from "xlsx";
import {
  DEFAULT_GEMINI_MODEL,
  FALLBACK_GEMINI_MODEL,
  GEMINI_SINGLE_ATTEMPT_OPTIONS,
  extractInteractionText,
  getGeminiClient,
  isGeminiConfigured,
  isGeminiFallbackEligibleError,
} from "@/lib/ai/genai";

export const VOCAB_FILE_MAX_BYTES = 10 * 1024 * 1024; // 10 MB

export type VocabFileFormat = "docx" | "doc" | "pdf" | "xlsx" | "xls";

export interface ParsedVocabWord {
  english: string;
  turkish: string;
  rowNumber?: number;
  source?: string;
}

export interface InvalidVocabRow {
  rowNumber: number;
  raw: string;
  reason: string;
}

export interface VocabParseResult {
  format: VocabFileFormat;
  filename: string;
  words: ParsedVocabWord[];
  duplicatesInFile: Array<{ english: string; turkish: string; count: number }>;
  invalidRows: InvalidVocabRow[];
  warnings: string[];
}

export class VocabFileError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "VocabFileError";
    this.status = status;
  }
}

const EN_HEADER_PATTERNS = [
  "english",
  "ingilizce",
  "i̇ngilizce",
  "word",
  "vocabulary",
  "vocab",
  "term",
  "kelime",
  "en",
  "eng",
];

const TR_HEADER_PATTERNS = [
  "turkish",
  "türkçe",
  "turkce",
  "meaning",
  "anlam",
  "anlamı",
  "anlami",
  "karşılık",
  "karsilik",
  "translation",
  "çeviri",
  "ceviri",
  "tr",
];

const INDEX_HEADER_PATTERNS = [
  "no",
  "no.",
  "#",
  "sıra",
  "sira",
  "index",
  "id",
  "num",
];

const TURKISH_CHAR_RE = /[çğıİöşüÇĞÖŞÜ]/;

export function normalizeWordKey(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/\s+/g, " ");
}

function cleanCell(raw: unknown): string {
  return String(raw ?? "")
    .replace(/\u0000/g, "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripHtmlTags(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyHeaderText(text: string): boolean {
  const lower = text.trim().toLocaleLowerCase("tr-TR");
  if (!lower) return false;
  if (lower.length > 32) return false;
  return (
    EN_HEADER_PATTERNS.includes(lower) ||
    TR_HEADER_PATTERNS.includes(lower) ||
    INDEX_HEADER_PATTERNS.includes(lower)
  );
}

function isLikelyTurkishHeader(text: string): boolean {
  const lower = text.trim().toLocaleLowerCase("tr-TR");
  return TR_HEADER_PATTERNS.some(
    (p) => lower === p || (lower.length <= 24 && lower.includes(p))
  );
}

function isLikelyEnglishHeader(text: string): boolean {
  const lower = text.trim().toLocaleLowerCase("tr-TR");
  return EN_HEADER_PATTERNS.some(
    (p) => lower === p || (lower.length <= 24 && lower.includes(p))
  );
}

function isIndexLike(text: string): boolean {
  return /^\d+[.)]?$/.test(text.trim());
}

function isNoiseLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (trimmed.length < 3) return true;
  if (/^[-_=*#•·.\s]+$/.test(trimmed)) return true;
  if (/^(sayfa|page)\s*\d+/i.test(trimmed)) return true;
  if (/^(unit|ünite)\s*\d+\b/i.test(trimmed) && !/[=:–—\-|\t]/.test(trimmed)) {
    return true;
  }
  return false;
}

function stripLeadingNumber(text: string): string {
  return text.replace(/^\s*(?:\d+\s*[.)\-–—]\s*|[•·*▪▸-]\s+)/, "").trim();
}

function isZipSignature(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    ((buf[2] === 0x03 && buf[3] === 0x04) ||
      (buf[2] === 0x05 && buf[3] === 0x06) ||
      (buf[2] === 0x07 && buf[3] === 0x08))
  );
}

function isOle2Signature(buf: Buffer): boolean {
  return (
    buf.length >= 8 &&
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

function isPdfSignature(buf: Buffer): boolean {
  return (
    buf.length >= 5 &&
    buf[0] === 0x25 && // %
    buf[1] === 0x50 && // P
    buf[2] === 0x44 && // D
    buf[3] === 0x46 && // F
    buf[4] === 0x2d    // -
  );
}

function detectFormat(file: File, buf: Buffer): VocabFileFormat {
  const lower = (file.name || "").toLowerCase().trim();
  if (lower.endsWith(".docx")) {
    if (!isZipSignature(buf)) {
      throw new VocabFileError(
        `"${file.name}" geçerli bir .docx Word dosyası değil. Dosyayı Word'den .docx olarak tekrar kaydedin.`
      );
    }
    return "docx";
  }
  if (lower.endsWith(".doc")) {
    if (!isOle2Signature(buf) && !isZipSignature(buf)) {
      throw new VocabFileError(
        `"${file.name}" geçerli bir .doc Word dosyası olarak doğrulanamadı.`
      );
    }
    return isZipSignature(buf) ? "docx" : "doc";
  }
  if (lower.endsWith(".xlsx")) {
    if (!isZipSignature(buf)) {
      throw new VocabFileError(
        `"${file.name}" geçerli bir .xlsx Excel dosyası değil.`
      );
    }
    return "xlsx";
  }
  if (lower.endsWith(".xls")) {
    return "xls";
  }
  if (lower.endsWith(".pdf")) {
    if (!isPdfSignature(buf)) {
      throw new VocabFileError(
        `"${file.name}" geçerli bir PDF dosyası değil.`
      );
    }
    return "pdf";
  }
  throw new VocabFileError(
    `"${file.name}" desteklenmiyor. Lütfen Word (.docx / .doc), PDF (.pdf) veya Excel (.xlsx / .xls) dosyası yükleyin.`
  );
}

/**
 * If columns look swapped (Turkish on left, English on right), flip them.
 */
function orientPair(a: string, b: string): { english: string; turkish: string } {
  const aHasTr = TURKISH_CHAR_RE.test(a);
  const bHasTr = TURKISH_CHAR_RE.test(b);
  if (aHasTr && !bHasTr) {
    return { english: b, turkish: a };
  }
  return { english: a, turkish: b };
}

function finalizePairs(
  rawPairs: ParsedVocabWord[],
  invalidRows: InvalidVocabRow[],
  warnings: string[],
  format: VocabFileFormat,
  filename: string
): VocabParseResult {
  const seen = new Map<string, { english: string; turkish: string; count: number }>();
  const words: ParsedVocabWord[] = [];

  for (const item of rawPairs) {
    const english = cleanCell(item.english);
    const turkish = cleanCell(item.turkish);
    if (!english && !turkish) continue;

    if (isLikelyHeaderText(english) && isLikelyHeaderText(turkish)) {
      continue;
    }
    if (!english || !turkish) {
      invalidRows.push({
        rowNumber: item.rowNumber ?? 0,
        raw: `${english} | ${turkish}`.trim(),
        reason: !english ? "İngilizce kelime eksik" : "Türkçe anlam eksik",
      });
      continue;
    }

    const key = normalizeWordKey(english);
    const existing = seen.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    seen.set(key, { english, turkish, count: 1 });
    words.push({
      english,
      turkish,
      rowNumber: item.rowNumber,
      source: item.source,
    });
  }

  const duplicatesInFile = Array.from(seen.values()).filter((x) => x.count > 1);
  if (duplicatesInFile.length > 0) {
    warnings.push(
      `Dosya içinde tekrar eden ${duplicatesInFile.length} kelime tespit edildi ve tekilleştirildi.`
    );
  }

  return {
    format,
    filename,
    words,
    duplicatesInFile,
    invalidRows: invalidRows.slice(0, 50),
    warnings,
  };
}

/**
 * Parse a 2D table of strings (from Excel or Word HTML table) with flexible
 * header detection (handles reversed columns, index columns, extra columns).
 */
function extractPairsFromMatrix(
  matrix: string[][],
  sourceLabel: string
): { pairs: ParsedVocabWord[]; invalid: InvalidVocabRow[] } {
  const pairs: ParsedVocabWord[] = [];
  const invalid: InvalidVocabRow[] = [];

  let enCol = -1;
  let trCol = -1;
  let headerRowIdx = -1;

  // Detect header row within first 5 non-empty rows
  for (let r = 0; r < Math.min(matrix.length, 6); r++) {
    const row = matrix[r].map(cleanCell);
    let foundEn = -1;
    let foundTr = -1;
    for (let c = 0; c < row.length; c++) {
      if (!row[c]) continue;
      if (foundEn === -1 && isLikelyEnglishHeader(row[c])) foundEn = c;
      else if (foundTr === -1 && isLikelyTurkishHeader(row[c])) foundTr = c;
    }
    if (foundEn !== -1 && foundTr !== -1 && foundEn !== foundTr) {
      enCol = foundEn;
      trCol = foundTr;
      headerRowIdx = r;
      break;
    }
  }

  for (let r = 0; r < matrix.length; r++) {
    if (r === headerRowIdx) continue;
    const rawRow = matrix[r].map(cleanCell);
    const nonEmpty = rawRow
      .map((val, col) => ({ val, col }))
      .filter((x) => x.val.length > 0);
    if (nonEmpty.length === 0) continue;

    // Skip obvious section title rows (only 1 non-empty cell)
    if (nonEmpty.length === 1) {
      const only = nonEmpty[0].val;
      if (isNoiseLine(only)) continue;
      const lineAttempt = parseTextLine(only, r + 1, sourceLabel);
      if (lineAttempt.pair) {
        pairs.push(lineAttempt.pair);
      } else if (!isLikelyHeaderText(only)) {
        invalid.push({
          rowNumber: r + 1,
          raw: only,
          reason: "Karşılık (Türkçe veya İngilizce) bulunamadı",
        });
      }
      continue;
    }

    if (enCol !== -1 && trCol !== -1) {
      const enVal = rawRow[enCol] ?? "";
      const trVal = rawRow[trCol] ?? "";
      if (!enVal && !trVal) continue;
      if (isLikelyHeaderText(enVal) && isLikelyHeaderText(trVal)) continue;
      pairs.push({
        english: enVal,
        turkish: trVal,
        rowNumber: r + 1,
        source: sourceLabel,
      });
      continue;
    }

    // No explicit header: drop leading index column like "1", "2.", etc.
    const filtered = isIndexLike(nonEmpty[0].val)
      ? nonEmpty.slice(1)
      : nonEmpty;

    if (filtered.length >= 2) {
      const first = filtered[0].val;
      const second = filtered[1].val;
      if (isLikelyHeaderText(first) && isLikelyHeaderText(second)) continue;
      const oriented = orientPair(first, second);
      pairs.push({
        english: oriented.english,
        turkish: oriented.turkish,
        rowNumber: r + 1,
        source: sourceLabel,
      });
    } else if (filtered.length === 1) {
      invalid.push({
        rowNumber: r + 1,
        raw: filtered[0].val,
        reason: "Eksik satır: hem İngilizce hem Türkçe anlam gerekli",
      });
    }
  }

  return { pairs, invalid };
}

function parseTextLine(
  rawLine: string,
  rowNumber: number,
  sourceLabel: string
): { pair: ParsedVocabWord | null; invalid: InvalidVocabRow | null } {
  const cleaned = stripLeadingNumber(cleanCell(rawLine));
  if (isNoiseLine(cleaned)) return { pair: null, invalid: null };

  const separators = ["\t", " | ", "|", " — ", " – ", " - ", " = ", " : ", ";", "\u2013", "\u2014"];
  for (const sep of separators) {
    if (!cleaned.includes(sep)) continue;
    const parts = cleaned.split(sep).map(cleanCell).filter(Boolean);
    if (parts.length >= 2) {
      const first = stripLeadingNumber(parts[0]);
      const second = parts.slice(1).join(" - ").trim();
      if (!first || !second) continue;
      if (isLikelyHeaderText(first) && isLikelyHeaderText(second)) {
        return { pair: null, invalid: null };
      }
      const oriented = orientPair(first, second);
      return {
        pair: {
          english: oriented.english,
          turkish: oriented.turkish,
          rowNumber,
          source: sourceLabel,
        },
        invalid: null,
      };
    }
  }

  // Fallback for colon without spaces (e.g. "apple:elma")
  if (cleaned.includes(":")) {
    const idx = cleaned.indexOf(":");
    const left = cleanCell(cleaned.slice(0, idx));
    const right = cleanCell(cleaned.slice(idx + 1));
    if (left && right && !isLikelyHeaderText(left)) {
      const oriented = orientPair(left, right);
      return {
        pair: {
          english: oriented.english,
          turkish: oriented.turkish,
          rowNumber,
          source: sourceLabel,
        },
        invalid: null,
      };
    }
  }

  // Fallback for compact hyphen only if word is short and non-sentence
  if (cleaned.includes("-") && cleaned.split("-").length === 2) {
    const [leftRaw, rightRaw] = cleaned.split("-");
    const left = cleanCell(leftRaw);
    const right = cleanCell(rightRaw);
    if (left.length >= 2 && right.length >= 2) {
      const oriented = orientPair(left, right);
      return {
        pair: {
          english: oriented.english,
          turkish: oriented.turkish,
          rowNumber,
          source: sourceLabel,
        },
        invalid: null,
      };
    }
  }

  return {
    pair: null,
    invalid:
      cleaned.length > 2 && cleaned.length < 90
        ? {
            rowNumber,
            raw: cleaned,
            reason: "Ayıraç bulunamadı (ör: kelime - anlam veya tablo)",
          }
        : null,
  };
}

function extractPairsFromText(
  text: string,
  sourceLabel: string
): { pairs: ParsedVocabWord[]; invalid: InvalidVocabRow[] } {
  const pairs: ParsedVocabWord[] = [];
  const invalid: InvalidVocabRow[] = [];
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");

  for (let i = 0; i < lines.length; i++) {
    const res = parseTextLine(lines[i], i + 1, sourceLabel);
    if (res.pair) pairs.push(res.pair);
    else if (res.invalid) invalid.push(res.invalid);
  }
  return { pairs, invalid };
}

function parseDocxHtmlTables(html: string): string[][][] {
  const tables: string[][][] = [];
  const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
  let tableMatch: RegExpExecArray | null;
  while ((tableMatch = tableRegex.exec(html)) !== null) {
    const tableHtml = tableMatch[1];
    const rows: string[][] = [];
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(tableHtml)) !== null) {
      const cells: string[] = [];
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRegex.exec(rowMatch[1])) !== null) {
        cells.push(stripHtmlTags(cellMatch[1]));
      }
      if (cells.some((c) => c.length > 0)) {
        rows.push(cells);
      }
    }
    if (rows.length > 0) {
      tables.push(rows);
    }
  }
  return tables;
}

function extractJsonArrayFromText(raw: string): Array<{ english?: string; turkish?: string }> {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  try {
    const parsed = JSON.parse(candidate);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.words)) return parsed.words;
  } catch {
    const start = candidate.indexOf("[");
    const end = candidate.lastIndexOf("]");
    if (start !== -1 && end > start) {
      try {
        const sliced = JSON.parse(candidate.slice(start, end + 1));
        if (Array.isArray(sliced)) return sliced;
      } catch {
        return [];
      }
    }
  }
  return [];
}

export async function parseVocabFile(file: File): Promise<VocabParseResult> {
  if (!file || file.size === 0) {
    throw new VocabFileError("Seçilen dosya boş. Lütfen geçerli bir dosya yükleyin.");
  }
  if (file.size > VOCAB_FILE_MAX_BYTES) {
    throw new VocabFileError(
      `"${file.name}" dosyası 10 MB sınırını aşıyor.`
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const format = detectFormat(file, buffer);
  const allPairs: ParsedVocabWord[] = [];
  const allInvalid: InvalidVocabRow[] = [];
  const warnings: string[] = [];

  if (format === "xlsx" || format === "xls") {
    try {
      const workbook = XLSX.read(buffer, { type: "buffer", codepage: 65001 });
      if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
        throw new VocabFileError("Excel dosyasında okunabilir sayfa bulunamadı.");
      }
      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: "",
          blankrows: false,
        });
        const stringMatrix = rows.map((row) =>
          Array.isArray(row) ? row.map(cleanCell) : []
        );
        const { pairs, invalid } = extractPairsFromMatrix(stringMatrix, sheetName);
        allPairs.push(...pairs);
        allInvalid.push(...invalid);
      }
    } catch (err) {
      if (err instanceof VocabFileError) throw err;
      throw new VocabFileError(
        `"${file.name}" Excel dosyası okunamadı. Dosya bozuk veya şifre korumalı olabilir.`
      );
    }
  } else if (format === "docx") {
    try {
      const htmlResult = await mammoth.convertToHtml({ buffer });
      const html = htmlResult.value ?? "";
      const tables = parseDocxHtmlTables(html);

      for (let i = 0; i < tables.length; i++) {
        const { pairs, invalid } = extractPairsFromMatrix(tables[i], `Tablo ${i + 1}`);
        allPairs.push(...pairs);
        allInvalid.push(...invalid);
      }

      // Also extract non-table text paragraphs so mixed docs are fully captured
      const htmlWithoutTables = html.replace(/<table[^>]*>[\s\S]*?<\/table>/gi, "\n");
      const plainFromOutside = htmlWithoutTables
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;/gi, "'");

      const outsideResult = extractPairsFromText(plainFromOutside, "Belge Metni");
      allPairs.push(...outsideResult.pairs);
      // Only include text invalid rows if no table yielded pairs
      if (tables.length === 0 || allPairs.length === 0) {
        allInvalid.push(...outsideResult.invalid);
      }
    } catch {
      throw new VocabFileError(
        `"${file.name}" Word dosyası okunamadı. Dosya bozuk veya şifre korumalı olabilir.`
      );
    }
  } else if (format === "doc") {
    try {
      const extractor = new WordExtractor();
      const doc = await extractor.extract(buffer);
      const body = doc.getBody() ?? "";
      const textboxes = doc.getTextboxes?.({ includeHeadersAndFooters: false }) ?? "";
      const rawText = [body, textboxes].filter(Boolean).join("\n");
      const res = extractPairsFromText(rawText, "Word (.doc)");
      allPairs.push(...res.pairs);
      allInvalid.push(...res.invalid);
    } catch {
      throw new VocabFileError(
        `"${file.name}" okunamadı. Lütfen Word'den .docx formatında kaydedip tekrar deneyin.`
      );
    }
  } else if (format === "pdf") {
    if (!isGeminiConfigured()) {
      throw new VocabFileError(
        "PDF dosyalarını okumak için GEMINI_API_KEY tanımlı olmalıdır. Alternatif olarak dosyayı Word (.docx) veya Excel (.xlsx) formatında yükleyebilirsiniz.",
        500
      );
    }

    try {
      const base64Data = buffer.toString("base64");
      const ai = getGeminiClient();
      const block = {
        type: "document" as const,
        mime_type: "application/pdf",
        data: base64Data,
      };
      const prompt = [
        "Bu PDF dosyasındaki TÜM İngilizce kelime ve Türkçe anlam çiftlerini çıkar.",
        "Tabloları, numaralı listeleri ve düz satırları eksiksiz oku.",
        "Türkçe karakterleri (ç, ğ, ı, İ, ö, ş, ü) kesinlikle koru.",
        "Başlıkları (English, Turkish, Unit vb.) ve boş satırları ekleme.",
        'Yalnızca geçerli JSON dizisi döndür: [{"english":"improve","turkish":"geliştirmek"}]',
        "Başka hiçbir açıklama yazma.",
      ].join("\n");

      let interaction;
      try {
        interaction = await ai.interactions.create(
          {
            model: DEFAULT_GEMINI_MODEL,
            input: [block, { type: "text", text: prompt }],
            generation_config: { thinking_level: "minimal" },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 30_000 }
        );
      } catch (primaryErr) {
        if (!isGeminiFallbackEligibleError(primaryErr)) throw primaryErr;
        interaction = await ai.interactions.create(
          {
            model: FALLBACK_GEMINI_MODEL,
            input: [block, { type: "text", text: prompt }],
            generation_config: { thinking_level: "minimal" },
            store: false,
          },
          { ...GEMINI_SINGLE_ATTEMPT_OPTIONS, timeout_ms: 25_000 }
        );
      }

      const rawText = extractInteractionText(interaction);
      const parsedArray = extractJsonArrayFromText(rawText);

      if (parsedArray.length > 0) {
        parsedArray.forEach((entry, idx) => {
          allPairs.push({
            english: cleanCell(entry.english),
            turkish: cleanCell(entry.turkish),
            rowNumber: idx + 1,
            source: "PDF",
          });
        });
      } else if (rawText.trim()) {
        const res = extractPairsFromText(rawText, "PDF");
        allPairs.push(...res.pairs);
        allInvalid.push(...res.invalid);
      }
    } catch (err) {
      if (err instanceof VocabFileError) throw err;
      throw new VocabFileError(
        `"${file.name}" PDF dosyası okunamadı. Daha net bir PDF veya Word/Excel dosyası deneyin.`,
        422
      );
    }
  }

  const result = finalizePairs(allPairs, allInvalid, warnings, format, file.name);
  if (result.words.length === 0) {
    throw new VocabFileError(
      `"${file.name}" dosyasından İngilizce–Türkçe kelime çifti okunamadı. Tablo veya "kelime - anlam" biçiminde olduğundan emin olun.`,
      422
    );
  }
  return result;
}
