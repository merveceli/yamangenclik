import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-helium";
export const FALLBACK_GEMINI_MODEL = "gemini-helium";
export const GEMINI_SINGLE_ATTEMPT_OPTIONS = { maxRetries: 0 } as const;

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY ortam değişkeni tanımlı değil. Lütfen sunucu ayarlarını kontrol edin."
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedApiKey = apiKey;
  }

  return cachedClient;
}

export function formatGeminiError(err: unknown): {
  message: string;
  status: number;
} {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  if (
    lower.includes("gemini_api_key") ||
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("403")
  ) {
    return {
      message:
        "Gemini API anahtarı geçersiz veya eksik. Lütfen Settings > Secrets panelinden kontrol edin.",
      status: 500,
    };
  }

  if (lower.includes("resource_exhausted") || lower.includes("429")) {
    return {
      message:
        "Yapay zeka kullanım kotası geçici olarak doldu. Lütfen birkaç saniye sonra tekrar deneyin.",
      status: 429,
    };
  }

  if (lower.includes("abort") || lower.includes("timeout")) {
    return {
      message:
        "Yapay zeka isteği zaman aşımına uğradı. Daha küçük bir dosya veya kısa metinle tekrar deneyin.",
      status: 504,
    };
  }

  return {
    message: raw || "Yapay zeka işlemi sırasında beklenmeyen bir hata oluştu.",
    status: 500,
  };
}

export function parseJsonResponse<T>(text: string | undefined, fallback: T): T {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return fallback;

  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  return JSON.parse(cleaned) as T;
}

export async function withGeminiRetry<T>(
  fn: () => Promise<T>,
  retries = 1
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : "";
      const isTransient =
        msg.includes("503") || msg.includes("429") || msg.includes("UNAVAILABLE");
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
  }
  throw lastError;
}

export function sanitizeGeminiErrorMessage(err: unknown): string {
  const { message } = formatGeminiError(err);
  return message
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED]")
    .replace(/(api[_-]?key\s*[=:]\s*)[^\s&,;]+/gi, "$1[REDACTED]")
    .trim();
}

export function isGeminiFallbackEligibleError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  return (
    lower.includes("429") ||
    lower.includes("500") ||
    lower.includes("503") ||
    lower.includes("504") ||
    lower.includes("resource_exhausted") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("timeout") ||
    lower.includes("abort")
  );
}

export function extractInteractionText(
  interaction:
    | {
        output_text?: string | null;
        outputs?: Array<{ text?: string | null }> | null;
      }
    | null
    | undefined
): string {
  if (!interaction) return "";
  if (typeof interaction.output_text === "string" && interaction.output_text) {
    return interaction.output_text;
  }
  if (Array.isArray(interaction.outputs)) {
    return interaction.outputs
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .filter(Boolean)
      .join("\n")
      .trim();
  }
  return "";
}

