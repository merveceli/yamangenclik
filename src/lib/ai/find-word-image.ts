import {
  DEFAULT_GEMINI_MODEL,
  getGeminiClient,
  isGeminiConfigured,
  parseJsonResponse,
  withGeminiRetry,
} from "@/lib/ai/genai";

export interface FoundWordImageResult {
  imageUrl: string | null;
  source:
    | "gemini_wikipedia"
    | "gemini_wikimedia"
    | "gemini_openverse"
    | "wikipedia"
    | "wikimedia"
    | "openverse"
    | "none";
  alt: string;
  queryUsed: string;
  attribution?: string | null;
  aiError?: string | null;
}

interface ImageCandidate {
  url: string;
  title: string;
  source: "wikipedia" | "wikimedia" | "openverse";
  width?: number;
  height?: number;
  attribution?: string | null;
}

interface GeminiPlanResponse {
  wikipediaTitles?: string[];
  openverseQuery?: string;
  alt?: string;
}

interface GeminiPickResponse {
  bestIndex?: number | null;
}

const IMAGE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const MISS_CACHE_TTL_MS = 5 * 60 * 1000;
const serverImageCache = new Map<
  string,
  { result: FoundWordImageResult; expiresAt: number }
>();

const BAD_TITLE_WORDS = [
  "disambiguation",
  "logo",
  "flag",
  "map",
  "coat of arms",
  "seal",
  "signature",
  "diagram",
  "chart",
  "wordmark",
  "banner",
  "screenshot",
  "album cover",
  "poster",
  "book cover",
  "newspaper",
  "icon",
  "symbol",
  "wikimedia",
  "commons-logo",
  "stub",
  "plaque",
  "grave",
  "stamp",
  "coin",
];

function normalizeCacheKey(english: string, turkish?: string | null): string {
  return `${english.trim().toLowerCase()}::${(turkish ?? "").trim().toLowerCase()}`;
}

function cleanPhraseForSearch(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, " ")
    .split("/")[0]
    .replace(/^(to|a|an|the)\s+/i, "")
    .replace(/[^\w\s'-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isUsableImageUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return false;
  const lower = trimmed.toLowerCase();
  if (
    lower.endsWith(".svg") ||
    lower.includes(".svg/") ||
    lower.includes(".svg?") ||
    lower.endsWith(".tif") ||
    lower.endsWith(".tiff") ||
    lower.endsWith(".pdf") ||
    lower.includes("wikimedia.org/wikipedia/commons/thumb/e/ea/flag") ||
    lower.includes("upload.wikimedia.org/wikipedia/en/thumb/9/99/question") ||
    lower.includes("no_image") ||
    lower.includes("placeholder")
  ) {
    return false;
  }
  return true;
}

function hasBadTitle(title: string): boolean {
  const lower = title.toLowerCase();
  return BAD_TITLE_WORDS.some((w) => lower.includes(w));
}

async function fetchWikipediaSummaryCandidate(
  title: string
): Promise<ImageCandidate | null> {
  const cleanTitle = title.trim().replace(/\s+/g, "_");
  if (!cleanTitle) return null;

  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanTitle)}`,
      {
        headers: {
          "User-Agent": "YamanGenclikEnglishApp/1.0 (Educational Flashcards)",
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(2800),
      }
    );
    if (!res.ok) return null;

    const data = (await res.json()) as {
      type?: string;
      title?: string;
      description?: string;
      thumbnail?: { source?: string; width?: number; height?: number };
    };

    if (data.type === "disambiguation") return null;
    const thumb = data.thumbnail?.source;
    if (!isUsableImageUrl(thumb)) return null;
    if ((data.thumbnail?.width ?? 0) < 120 || (data.thumbnail?.height ?? 0) < 100) {
      return null;
    }

    const label = [data.title, data.description].filter(Boolean).join(" — ");
    if (hasBadTitle(thumb) || hasBadTitle(data.title ?? "")) return null;

    return {
      url: thumb,
      title: label || title,
      source: "wikipedia",
      width: data.thumbnail?.width,
      height: data.thumbnail?.height,
      attribution: data.title ? `Wikipedia: ${data.title}` : "Wikipedia",
    };
  } catch {
    return null;
  }
}

async function fetchWikipediaSearchTitles(
  query: string,
  limit = 3
): Promise<string[]> {
  const clean = query.trim();
  if (!clean) return [];
  try {
    const url = new URL("https://en.wikipedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("list", "search");
    url.searchParams.set("srsearch", clean);
    url.searchParams.set("srlimit", String(limit));
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "YamanGenclikEnglishApp/1.0 (Educational Flashcards)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    return (data.query?.search ?? [])
      .map((item) => item.title?.trim() ?? "")
      .filter((t) => Boolean(t) && !hasBadTitle(t));
  } catch {
    return [];
  }
}

async function fetchWikimediaCommonsCandidates(
  query: string,
  limit = 6
): Promise<ImageCandidate[]> {
  const clean = query.trim();
  if (!clean) return [];

  try {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.searchParams.set("action", "query");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrnamespace", "6");
    url.searchParams.set("gsrsearch", `${clean} filetype:bitmap`);
    url.searchParams.set("gsrlimit", String(limit));
    url.searchParams.set("prop", "imageinfo");
    url.searchParams.set("iiprop", "url|size|mime");
    url.searchParams.set("iiurlwidth", "480");
    url.searchParams.set("format", "json");
    url.searchParams.set("origin", "*");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "YamanGenclikEnglishApp/1.0 (Educational Flashcards)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4200),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            index?: number;
            imageinfo?: Array<{
              thumburl?: string;
              url?: string;
              width?: number;
              height?: number;
              thumbwidth?: number;
              thumbheight?: number;
              mime?: string;
            }>;
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const out: ImageCandidate[] = [];

    for (const page of pages) {
      const info = page.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !/^image\/(jpeg|png|webp)$/i.test(info.mime)) continue;
      const candidateUrl = info.thumburl || info.url;
      if (!isUsableImageUrl(candidateUrl)) continue;
      const width = info.thumbwidth ?? info.width ?? 0;
      const height = info.thumbheight ?? info.height ?? 0;
      if (width > 0 && width < 160) continue;
      if (height > 0 && height < 120) continue;
      if (width > 0 && height > 0 && (width / height > 2.8 || height / width > 2.8)) {
        continue;
      }

      const rawTitle = (page.title ?? "").replace(/^File:/i, "").replace(/\.[a-z0-9]+$/i, "");
      if (hasBadTitle(rawTitle) || hasBadTitle(candidateUrl)) continue;

      out.push({
        url: candidateUrl,
        title: rawTitle.slice(0, 120) || clean,
        source: "wikimedia",
        width,
        height,
        attribution: "Wikimedia Commons",
      });
    }

    return out;
  } catch {
    return [];
  }
}

async function fetchOpenverseCandidates(
  query: string,
  limit = 6
): Promise<ImageCandidate[]> {
  const cleanQuery = query.trim();
  if (!cleanQuery) return [];

  try {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", cleanQuery);
    url.searchParams.set("page_size", String(limit));
    url.searchParams.set("mature", "false");
    url.searchParams.set("extension", "jpg,png,webp");

    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "YamanGenclikEnglishApp/1.0 (Educational Flashcards)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];

    const data = (await res.json()) as {
      results?: Array<{
        title?: string;
        thumbnail?: string;
        url?: string;
        width?: number;
        height?: number;
        creator?: string;
        source?: string;
      }>;
    };

    const results: ImageCandidate[] = [];
    for (const item of data.results ?? []) {
      const candidateUrl = item.thumbnail || item.url;
      if (!isUsableImageUrl(candidateUrl)) continue;
      if ((item.width ?? 0) > 0 && (item.width ?? 0) < 180) continue;
      if ((item.height ?? 0) > 0 && (item.height ?? 0) < 140) continue;
      if (hasBadTitle(item.title ?? "")) continue;

      results.push({
        url: candidateUrl,
        title: (item.title ?? cleanQuery).slice(0, 120),
        source: "openverse",
        width: item.width,
        height: item.height,
        attribution: item.creator
          ? `${item.creator} (${item.source ?? "Openverse"})`
          : item.source ?? "Openverse",
      });
    }

    return results;
  } catch {
    return [];
  }
}

async function planSearchWithGemini(
  english: string,
  turkish?: string | null,
  exampleSentence?: string | null,
  refresh?: boolean
): Promise<{ plan: GeminiPlanResponse | null; error: string | null }> {
  if (!isGeminiConfigured()) {
    return { plan: null, error: null };
  }

  try {
    const ai = getGeminiClient();
    const prompt = [
      `English flashcard word/phrase: "${english}"`,
      turkish ? `Turkish meaning: "${turkish}"` : "",
      exampleSentence ? `Example sentence: "${exampleSentence}"` : "",
      refresh
        ? "Provide DIFFERENT concrete visual alternatives than the most obvious first choice."
        : "",
      "Task: Suggest the best visual concepts to find a clear, kid-friendly, accurate real photo/illustration for a 5th-grade English vocabulary flashcard.",
      "- wikipediaTitles: 1 to 3 exact English Wikipedia article titles whose main thumbnail clearly shows this concept (prefer concrete objects, scenes, animals, foods, professions, activities).",
      "- openverseQuery: 2 to 3 simple English keywords for a Creative Commons photo search (no words like cartoon, vector, or clipart unless essential).",
      "- alt: Short Turkish description (2-4 words) for the image alt text.",
    ]
      .filter(Boolean)
      .join("\n");

    const interaction = await withGeminiRetry(() =>
      ai.interactions.create({
        model: DEFAULT_GEMINI_MODEL,
        input: prompt,
        system_instruction:
          "You help an English-learning app for Turkish 5th-grade students find accurate, child-safe, concrete flashcard images. Always return valid JSON only.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              wikipediaTitles: {
                type: "array",
                items: { type: "string" },
                description: "Exact English Wikipedia article titles",
              },
              openverseQuery: {
                type: "string",
                description: "Short English visual search query",
              },
              alt: {
                type: "string",
                description: "Short Turkish alt description",
              },
            },
            required: ["wikipediaTitles", "openverseQuery", "alt"],
          },
        },
        store: false,
      })
    );

    const parsed = parseJsonResponse<GeminiPlanResponse>(
      interaction.output_text,
      {}
    );
    return { plan: parsed, error: null };
  } catch (err) {
    return {
      plan: null,
      error: err instanceof Error ? err.message : "Gemini planlama hatası.",
    };
  }
}

async function pickBestCandidateWithGemini(
  english: string,
  turkish: string | null | undefined,
  candidates: ImageCandidate[]
): Promise<number | null> {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return 0;
  if (!isGeminiConfigured()) return 0;

  try {
    const ai = getGeminiClient();
    const listText = candidates
      .map(
        (c, idx) =>
          `${idx}: [${c.source}] ${c.title} (${c.width ?? "?"}x${c.height ?? "?"})`
      )
      .join("\n");

    const interaction = await withGeminiRetry(() =>
      ai.interactions.create({
        model: DEFAULT_GEMINI_MODEL,
        input: `Vocabulary word: "${english}"${turkish ? ` (Turkish: "${turkish}")` : ""}\nCandidates:\n${listText}\nPick the index (0 to ${candidates.length - 1}) of the single image that best, clearest, and most safely illustrates this exact word for a 5th-grade student. Return null if none match well.`,
        system_instruction:
          "Reject unrelated photos, people's portraits (unless the word is a person/profession), text documents, vintage posters, or confusing metaphors. Prefer direct, clear visual matches.",
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              bestIndex: {
                type: ["integer", "null"],
                description: "Zero-based index of best candidate or null",
              },
            },
            required: ["bestIndex"],
          },
        },
        store: false,
      })
    );

    const parsed = parseJsonResponse<GeminiPickResponse>(
      interaction.output_text,
      { bestIndex: 0 }
    );
    if (
      typeof parsed.bestIndex === "number" &&
      parsed.bestIndex >= 0 &&
      parsed.bestIndex < candidates.length
    ) {
      return parsed.bestIndex;
    }
    return null;
  } catch {
    return 0;
  }
}

export async function findWordImageWithAI(params: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  refresh?: boolean;
}): Promise<FoundWordImageResult> {
  const english = params.english.trim();
  const turkish = params.turkish?.trim() || null;
  const exampleSentence = params.exampleSentence?.trim() || null;
  const cleanedPhrase = cleanPhraseForSearch(english) || english;

  if (!english) {
    return {
      imageUrl: null,
      source: "none",
      alt: "",
      queryUsed: "",
    };
  }

  const cacheKey = normalizeCacheKey(english, turkish);
  if (!params.refresh) {
    const cached = serverImageCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }
  }

  // Fast path 1: direct Wikipedia REST summary for the word or cleaned phrase
  if (!params.refresh) {
    const directCandidates = Array.from(
      new Set([english, cleanedPhrase].filter(Boolean))
    );
    for (const term of directCandidates) {
      const directWiki = await fetchWikipediaSummaryCandidate(term);
      if (directWiki) {
        const fastResult: FoundWordImageResult = {
          imageUrl: directWiki.url,
          source: "wikipedia",
          alt: `${english} görseli`,
          queryUsed: directWiki.title,
          attribution: directWiki.attribution ?? null,
          aiError: null,
        };
        serverImageCache.set(cacheKey, {
          result: fastResult,
          expiresAt: Date.now() + IMAGE_CACHE_TTL_MS,
        });
        return fastResult;
      }
    }
  }

  const { plan, error: aiError } = await planSearchWithGemini(
    english,
    turkish,
    exampleSentence,
    params.refresh
  );

  const searchSeed = (plan?.openverseQuery || cleanedPhrase || english).trim();
  const alt = (plan?.alt || `${english} görseli`).trim();

  // Gather Wikipedia titles from Gemini planner + Wikipedia Search API
  const wikiSearchTitles = await fetchWikipediaSearchTitles(searchSeed, 3);
  const wikiTitles = Array.from(
    new Set(
      [
        ...(plan?.wikipediaTitles ?? []),
        ...wikiSearchTitles,
        ...(params.refresh ? [english, cleanedPhrase] : []),
      ]
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 5)
    )
  );

  // Fetch Wikipedia summaries and Wikimedia Commons in parallel
  const [wikiResultsRaw, commonsResults] = await Promise.all([
    Promise.all(wikiTitles.map((t) => fetchWikipediaSummaryCandidate(t))),
    fetchWikimediaCommonsCandidates(searchSeed, 6),
  ]);

  const seenUrls = new Set<string>();
  const candidates: ImageCandidate[] = [];
  const pushUnique = (item: ImageCandidate | null) => {
    if (!item || seenUrls.has(item.url)) return;
    seenUrls.add(item.url);
    candidates.push(item);
  };

  for (const item of wikiResultsRaw) pushUnique(item);
  for (const item of commonsResults) pushUnique(item);

  // If still thin (or refresh requested), query Openverse as well
  if (candidates.length < 2 || params.refresh) {
    const openverseResults = await fetchOpenverseCandidates(searchSeed, 6);
    for (const item of openverseResults) pushUnique(item);
  }

  // Last-chance broader Wikimedia Commons / Openverse query using individual core word
  if (candidates.length === 0) {
    const words = cleanedPhrase.split(/\s+/).filter((w) => w.length >= 3);
    const coreTerm = words[words.length - 1];
    if (coreTerm && coreTerm.toLowerCase() !== searchSeed.toLowerCase()) {
      const [fallbackWiki, fallbackCommons, fallbackOpenverse] =
        await Promise.all([
          fetchWikipediaSummaryCandidate(coreTerm),
          fetchWikimediaCommonsCandidates(coreTerm, 4),
          fetchOpenverseCandidates(coreTerm, 4),
        ]);
      pushUnique(fallbackWiki);
      for (const item of fallbackCommons) pushUnique(item);
      for (const item of fallbackOpenverse) pushUnique(item);
    }
  }

  let selected: ImageCandidate | null = null;
  if (candidates.length > 0) {
    if (
      candidates.length === 1 &&
      !params.refresh
    ) {
      selected = candidates[0];
    } else {
      const pickedIdx = await pickBestCandidateWithGemini(
        english,
        turkish,
        candidates.slice(0, 8)
      );
      if (pickedIdx !== null) {
        selected = candidates[pickedIdx] ?? null;
      } else {
        selected =
          candidates.find((c) => c.source === "wikipedia") ??
          candidates.find((c) => c.source === "wikimedia") ??
          candidates[0] ??
          null;
      }
    }
  }

  const usedGemini = Boolean(plan);
  const resultSource: FoundWordImageResult["source"] = !selected
    ? "none"
    : selected.source === "wikipedia"
      ? usedGemini
        ? "gemini_wikipedia"
        : "wikipedia"
      : selected.source === "wikimedia"
        ? usedGemini
          ? "gemini_wikimedia"
          : "wikimedia"
        : usedGemini
          ? "gemini_openverse"
          : "openverse";

  const result: FoundWordImageResult = selected
    ? {
        imageUrl: selected.url,
        source: resultSource,
        alt,
        queryUsed:
          selected.source === "wikipedia" ? selected.title : searchSeed,
        attribution: selected.attribution ?? null,
        aiError,
      }
    : {
        imageUrl: null,
        source: "none",
        alt,
        queryUsed: searchSeed,
        aiError,
      };

  serverImageCache.set(cacheKey, {
    result,
    expiresAt: Date.now() + (result.imageUrl ? IMAGE_CACHE_TTL_MS : MISS_CACHE_TTL_MS),
  });

  return result;
}
