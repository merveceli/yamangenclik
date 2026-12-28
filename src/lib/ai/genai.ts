import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-helium";
export const FALLBACK_GEMINI_MODEL = "gemini-3.5-flash-lite";

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "API anahtarı bulunamadı. GEMINI_API_KEY ortam değişkeni tanımlı değil."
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

export const GEMINI_SINGLE_ATTEMPT_OPTIONS = {
  timeout_ms: 24_000,
  retries: { strategy: "none" as const },
};

export function sanitizeGeminiErrorMessage(input: unknown): string {
  const raw = input instanceof Error ? input.message : String(input ?? "");
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{20,}/g, "[REDACTED_KEY]")
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/\s+/g, " ")
    .trim();
}

export function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== "object") return "";
  const obj = interaction as {
    output_text?: unknown;
    steps?: Array<{
      type?: unknown;
      content?: Array<{ type?: unknown; text?: unknown }>;
    }>;
  };
  if (typeof obj.output_text === "string" && obj.output_text.trim()) {
    return obj.output_text.trim();
  }
  if (Array.isArray(obj.steps)) {
    const parts: string[] = [];
    for (let i = obj.steps.length - 1; i >= 0; i--) {
      const step = obj.steps[i];
      if (!step || typeof step !== "object") continue;
      if (step.type === "user_input") break;
      if (Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === "text" && typeof item.text === "string" && item.text.trim()) {
            parts.push(item.text);
          }
        }
      }
    }
    return parts.reverse().join("").trim();
  }
  return "";
}

function getErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const candidate = err as { status?: unknown; code?: unknown; statusCode?: unknown };
  for (const val of [candidate.status, candidate.statusCode, candidate.code]) {
    if (typeof val === "number" && val >= 400 && val <= 599) return val;
    if (typeof val === "string" && /^[45]\d{2}$/.test(val)) return Number(val);
  }
  return undefined;
}

export function isGeminiFallbackEligibleError(err: unknown): boolean {
  const status = getErrorStatus(err);
  const raw = sanitizeGeminiErrorMessage(err);
  const lower = raw.toLowerCase();

  // Never fallback on missing/invalid API key or auth errors
  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    lower.includes("gemini_api_key") ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("anahtarı bulunamadı")
  ) {
    return false;
  }

  return (
    status === 404 ||
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes("not_found") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("internal") ||
    lower.includes("deadline") ||
    lower.includes("timeout") ||
    lower.includes("model")
  );
}

export function formatGeminiError(err: unknown): {
  message: string;
  status: number;
} {
  const statusCode = getErrorStatus(err);
  const raw = sanitizeGeminiErrorMessage(err);
  const lower = raw.toLowerCase();

  if (
    lower.includes("anahtarı bulunamadı") ||
    lower.includes("gemini_api_key") ||
    lower.includes("tanımlı değil")
  ) {
    return {
      message: "GEMINI_API_KEY tanımlı değil. Lütfen sunucu ortam değişkenlerini kontrol edin.",
      status: 500,
    };
  }

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("unauthenticated")
  ) {
    return {
      message:
        "Gemini API anahtarı geçersiz veya yetkisiz. Lütfen sunucu ortam değişkenini kontrol edin.",
      status: statusCode === 401 ? 401 : 403,
    };
  }

  if (statusCode === 400 || lower.includes("invalid_argument")) {
    const detail = raw.slice(0, 180);
    return {
      message: detail
        ? `Gemini isteği geçersiz (400): ${detail}`
        : "Gemini isteği geçersiz (400). Gönderilen dosya veya metin formatını kontrol edin.",
      status: 400,
    };
  }

  if (statusCode === 404 || lower.includes("not_found")) {
    return {
      message:
        "Yapay zeka modeli bulunamadı (404). Lütfen model adını veya API sürümünü kontrol edin.",
      status: 404,
    };
  }

  if (
    statusCode === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("quota")
  ) {
    return {
      message:
        "Yapay zeka kullanım kotası geçici olarak doldu (429). Lütfen birkaç saniye sonra tekrar deneyin.",
      status: 429,
    };
  }

  if (
    statusCode === 503 ||
    lower.includes("unavailable") ||
    lower.includes("overloaded")
  ) {
    return {
      message:
        "Yapay zeka servisi şu anda yoğun (503). Lütfen birkaç saniye sonra tekrar deneyin.",
      status: 503,
    };
  }

  if (
    statusCode === 504 ||
    lower.includes("abort") ||
    lower.includes("timeout") ||
    lower.includes("deadline")
  ) {
    return {
      message:
        "Yapay zeka isteği zaman aşımına uğradı (504). Daha küçük bir dosya veya daha kısa metinle tekrar deneyin.",
      status: 504,
    };
  }

  if (err instanceof SyntaxError || lower.includes("unexpected token") || lower.includes("json")) {
    return {
      message:
        "Yapay zeka beklenen JSON formatında yanıt döndürmedi (502). Lütfen tekrar deneyin.",
      status: 502,
    };
  }

  if (
    lower.includes("fetch failed") ||
    lower.includes("econnreset") ||
    lower.includes("enotfound") ||
    lower.includes("etimedout") ||
    lower.includes("socket hang up")
  ) {
    return {
      message:
        "Sunucu yapay zeka servisine bağlanamadı (502). Lütfen birkaç saniye sonra tekrar deneyin.",
      status: 502,
    };
  }

  return {
    message: raw.slice(0, 240) || "Yapay zeka işlemi sırasında beklenmeyen bir hata oluştu.",
    status: statusCode && statusCode >= 400 && statusCode <= 599 ? statusCode : 500,
  };
}

export function parseJsonResponse<T>(text: string | undefined, fallback: T): T {
  const trimmed = (text ?? "").trim();
  if (!trimmed) return fallback;

  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned) as T;
  } catch (firstErr) {
    const firstObj = cleaned.indexOf("{");
    const lastObj = cleaned.lastIndexOf("}");
    if (firstObj !== -1 && lastObj > firstObj) {
      return JSON.parse(cleaned.slice(firstObj, lastObj + 1)) as T;
    }
    const firstArr = cleaned.indexOf("[");
    const lastArr = cleaned.lastIndexOf("]");
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(cleaned.slice(firstArr, lastArr + 1)) as T;
    }
    throw firstErr;
  }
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
      const status = getErrorStatus(err);
      const msg = sanitizeGeminiErrorMessage(err).toLowerCase();
      const isTransient =
        status === 503 ||
        status === 502 ||
        status === 500 ||
        status === 429 ||
        msg.includes("unavailable") ||
        msg.includes("overloaded") ||
        msg.includes("econnreset") ||
        msg.includes("fetch failed");
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastError;
}
