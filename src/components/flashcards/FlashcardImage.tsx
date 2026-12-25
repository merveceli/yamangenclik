"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ImageOff, Sparkles } from "lucide-react";

interface CachedEntry {
  url: string | null;
  alt: string;
}

const SESSION_STORAGE_KEY = "yg_word_image_cache_v1";
const MAX_SESSION_ENTRIES = 250;

const clientImageCache = new Map<string, CachedEntry>();
const pendingRequests = new Map<string, Promise<CachedEntry>>();
let hydratedFromStorage = false;

function hydrateClientCache() {
  if (hydratedFromStorage || typeof window === "undefined") return;
  hydratedFromStorage = true;
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CachedEntry>;
    for (const [k, v] of Object.entries(parsed)) {
      if (v && typeof v.url === "string" && v.url.startsWith("https://")) {
        clientImageCache.set(k, { url: v.url, alt: v.alt || `${k} görseli` });
      }
    }
  } catch {
    // Ignore storage read errors
  }
}

function persistClientCache() {
  if (typeof window === "undefined") return;
  try {
    const entries: Record<string, CachedEntry> = {};
    let count = 0;
    for (const [k, v] of clientImageCache.entries()) {
      if (!v.url) continue;
      entries[k] = v;
      count += 1;
      if (count >= MAX_SESSION_ENTRIES) break;
    }
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore quota errors
  }
}

export function normalizeWordCacheKey(english: string): string {
  return english.trim().toLowerCase();
}

export async function fetchWordImageClient(params: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  flashcardId?: string | null;
  wordId?: string | null;
  initialUrl?: string | null;
}): Promise<CachedEntry> {
  hydrateClientCache();
  const key = normalizeWordCacheKey(params.english);
  if (!key) return { url: null, alt: "" };

  if (params.initialUrl?.trim()) {
    const entry = {
      url: params.initialUrl.trim(),
      alt: `${params.english} görseli`,
    };
    clientImageCache.set(key, entry);
    persistClientCache();
    return entry;
  }

  const cached = clientImageCache.get(key);
  if (cached) return cached;

  const inflight = pendingRequests.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const res = await fetch("/api/word-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          english: params.english,
          turkish: params.turkish ?? null,
          exampleSentence: params.exampleSentence ?? null,
          flashcardId: params.flashcardId ?? null,
          wordId: params.wordId ?? null,
        }),
      });
      if (!res.ok) {
        return { url: null, alt: `${params.english} görseli` };
      }
      const data = (await res.json()) as {
        imageUrl?: string | null;
        alt?: string;
      };
      const entry: CachedEntry = {
        url: data.imageUrl ?? null,
        alt: data.alt || `${params.english} görseli`,
      };
      // Only permanently cache hits in sessionStorage; keep misses briefly in memory
      clientImageCache.set(key, entry);
      if (entry.url) {
        persistClientCache();
      }
      return entry;
    } catch {
      return { url: null, alt: `${params.english} görseli` };
    } finally {
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, promise);
  return promise;
}

export function prefetchWordImages(
  items: Array<{
    english: string;
    turkish?: string | null;
    exampleSentence?: string | null;
    imageUrl?: string | null;
    wordId?: string | null;
  }>,
  maxCount = 12
): void {
  if (typeof window === "undefined" || items.length === 0) return;
  hydrateClientCache();
  const slice = items.slice(0, maxCount).filter((item) => item.english?.trim());
  if (slice.length === 0) return;

  // Throttle to batches of 3 so we don't burst upstream image APIs
  let cursor = 0;
  const runBatch = async () => {
    while (cursor < slice.length) {
      const batch = slice.slice(cursor, cursor + 3);
      cursor += 3;
      await Promise.all(
        batch.map((item) =>
          fetchWordImageClient({
            english: item.english,
            turkish: item.turkish ?? null,
            exampleSentence: item.exampleSentence ?? null,
            initialUrl: item.imageUrl ?? null,
            wordId: item.wordId ?? null,
          })
        )
      );
    }
  };
  void runBatch();
}

export function useResolvedWordImage(params: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  flashcardId?: string | null;
  wordId?: string | null;
  imageUrl?: string | null;
}) {
  const { english, turkish, exampleSentence, flashcardId, wordId, imageUrl } =
    params;
  const key = normalizeWordCacheKey(english);
  const [resolved, setResolved] = useState<{
    key: string;
    url: string | null;
    alt: string;
  } | null>(null);
  const [brokenKey, setBrokenKey] = useState<string | null>(null);

  const cached = !imageUrl ? clientImageCache.get(key) : undefined;
  const activeUrl =
    imageUrl?.trim() ||
    cached?.url ||
    (resolved?.key === key ? resolved.url : null);
  const activeAlt = imageUrl?.trim()
    ? `${english} görseli`
    : cached?.alt ||
      (resolved?.key === key ? resolved.alt : `${english} görseli`);
  const hasAttempted =
    Boolean(imageUrl?.trim()) || Boolean(cached) || resolved?.key === key;

  useEffect(() => {
    if (!key) return;
    hydrateClientCache();

    if (imageUrl?.trim()) {
      clientImageCache.set(key, {
        url: imageUrl.trim(),
        alt: `${english} görseli`,
      });
      return;
    }

    let active = true;

    if (clientImageCache.has(key)) {
      const hit = clientImageCache.get(key)!;
      queueMicrotask(() => {
        if (!active) return;
        setResolved({ key, url: hit.url, alt: hit.alt });
      });
      return () => {
        active = false;
      };
    }

    fetchWordImageClient({
      english,
      turkish,
      exampleSentence,
      flashcardId,
      wordId,
    }).then((entry) => {
      if (!active) return;
      setResolved({
        key,
        url: entry.url,
        alt: entry.alt,
      });
    });

    return () => {
      active = false;
    };
  }, [key, english, turkish, exampleSentence, flashcardId, wordId, imageUrl]);

  const showImage = Boolean(activeUrl && brokenKey !== `${key}::${activeUrl}`);
  const isLoading = !hasAttempted && Boolean(key);

  return {
    activeUrl,
    activeAlt,
    showImage,
    isLoading,
    markBroken: () => setBrokenKey(`${key}::${activeUrl}`),
  };
}

export function WordImageThumb({
  english,
  turkish,
  exampleSentence,
  wordId,
  imageUrl,
  size = "md",
  className = "",
  fallback = null,
}: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  wordId?: string | null;
  imageUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "fill";
  className?: string;
  fallback?: ReactNode;
}) {
  const { activeUrl, activeAlt, showImage, isLoading, markBroken } =
    useResolvedWordImage({
      english,
      turkish,
      exampleSentence,
      wordId,
      imageUrl,
    });

  const sizeClass =
    size === "xs"
      ? "w-9 h-9 rounded-lg"
      : size === "sm"
        ? "w-12 h-12 rounded-xl"
        : size === "md"
          ? "w-16 h-16 rounded-2xl"
          : size === "lg"
            ? "w-28 h-24 sm:w-36 sm:h-28 rounded-2xl"
            : "w-full h-full rounded-xl";

  if (!showImage && !isLoading) {
    if (fallback) return <>{fallback}</>;
    if (size === "xs" || size === "sm") return null;
    return (
      <div
        className={`${sizeClass} bg-white/10 border border-white/15 flex items-center justify-center shrink-0 text-slate-400 ${className}`}
      >
        <ImageOff className="w-4 h-4" />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} overflow-hidden shrink-0 bg-[#F2EDE2] border border-black/15 flex items-center justify-center relative ${className}`}
    >
      {showImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={activeUrl!}
          alt={activeAlt}
          className="w-full h-full object-cover block"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={markBroken}
        />
      ) : (
        <div className="w-full h-full animate-pulse bg-[#E8E2D5] flex items-center justify-center">
          <Sparkles className="w-3.5 h-3.5 text-[#FF7139]" />
        </div>
      )}
    </div>
  );
}

export default function FlashcardImage({
  english,
  turkish,
  exampleSentence,
  flashcardId,
  wordId,
  imageUrl,
  className = "",
}: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  flashcardId?: string | null;
  wordId?: string | null;
  imageUrl?: string | null;
  className?: string;
}) {
  const { activeUrl, activeAlt, showImage, isLoading, markBroken } =
    useResolvedWordImage({
      english,
      turkish,
      exampleSentence,
      flashcardId,
      wordId,
      imageUrl,
    });

  return (
    <div className={`fci-frame ${className}`}>
      {showImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={activeUrl!}
          alt={activeAlt}
          className="fci-img"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={markBroken}
        />
      ) : isLoading ? (
        <div className="fci-placeholder fci-placeholder--loading">
          <Sparkles size={18} className="fci-pulse" />
          <span>Görsel aranıyor...</span>
        </div>
      ) : (
        <div className="fci-placeholder">
          <ImageOff size={20} />
          <span>Görsel bulunamadı</span>
        </div>
      )}
    </div>
  );
}
