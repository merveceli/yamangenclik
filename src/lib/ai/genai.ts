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
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  // Never fallback on missing/invalid API key or auth errors
  if (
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
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    lower.includes("not_found") ||
    lower.includes("unavailable") ||
    lower.includes("overloaded") ||
    lower.includes("internal") ||
    lower.includes("deadline") ||
    lower.includes("model")
  );
}

export function formatGeminiError(err: unknown): {
  message: string;
  status: number;
} {
  const statusCode = getErrorStatus(err);
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  if (
    lower.includes("anahtarı bulunamadı") ||
    lower.includes("gemini_api_key") ||
    lower.includes("tanımlı değil")
  ) {
    return {
      message:
        "API anahtarı bulunamadı. Sunucu ayarlarında GEMINI_API_KEY tanımlı değil.",
      status: 503,
    };
  }

  if (
    statusCode === 403 ||
    lower.includes("api_key_invalid") ||
    lower.includes("api key not valid") ||
    lower.includes("permission_denied") ||
    lower.includes("403")
  ) {
    return {
      message:
        "Gemini API anahtarı geçersiz veya yetkisiz (403). Lütfen Settings > Secrets panelinden kontrol edin.",
      status: 403,
    };
  }

  if (statusCode === 404 || lower.includes("not_found") || lower.includes("404")) {
    return {
      message:
        "Yapay zeka modeli bulunamadı (404). Lütfen model adını veya API sürümünü kontrol edin.",
      status: 404,
    };
  }

  if (
    statusCode === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("429")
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
    lower.includes("overloaded") ||
    lower.includes("503")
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
    message: raw || "Yapay zeka işlemi sırasında beklenmeyen bir hata oluştu.",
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
      const msg = (err instanceof Error ? err.message : String(err ?? "")).toLowerCase();
      const isTransient =
        status === 503 ||
        status === 502 ||
        status === 500 ||
        status === 429 ||
        msg.includes("503") ||
        msg.includes("502") ||
        msg.includes("429") ||
        msg.includes("unavailable") ||
        msg.includes("overloaded") ||
        msg.includes("econnreset") ||
        msg.includes("fetch failed");
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  throw lastError;
}
