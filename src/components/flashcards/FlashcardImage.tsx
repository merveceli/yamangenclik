"use client";

import { useState, type ReactNode } from "react";
import { getWordVisual } from "@/lib/games/word-visuals";

interface CachedEntry {
  url: string | null;
  alt: string;
}

const clientImageCache = new Map<string, CachedEntry>();

export function normalizeWordCacheKey(english: string): string {
  return english.trim().toLowerCase();
}

/**
 * Manual-only lookup helper kept for explicit teacher/editor image search actions.
 * Gameplay components do NOT call this automatically so unrelated photos never appear.
 */
export async function fetchWordImageClient(params: {
  english: string;
  turkish?: string | null;
  exampleSentence?: string | null;
  flashcardId?: string | null;
  wordId?: string | null;
  initialUrl?: string | null;
}): Promise<CachedEntry> {
  const key = normalizeWordCacheKey(params.english);
  if (!key) return { url: null, alt: "" };

  if (params.initialUrl?.trim()) {
    const entry = {
      url: params.initialUrl.trim(),
      alt: `${params.english} görseli`,
    };
    clientImageCache.set(key, entry);
    return entry;
  }

  const cached = clientImageCache.get(key);
  if (cached) return cached;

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
    clientImageCache.set(key, entry);
    return entry;
  } catch {
    return { url: null, alt: `${params.english} görseli` };
  }
}

/**
 * No-op during gameplay: automatic background Wikipedia/Openverse searches
 * are disabled to eliminate lag and prevent unrelated images.
 */
export function prefetchWordImages(
  _items: Array<{
    english: string;
    turkish?: string | null;
    exampleSentence?: string | null;
    imageUrl?: string | null;
    wordId?: string | null;
  }>,
  _maxCount = 12
): void {
  void _items;
  void _maxCount;
}

function isSafeImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith("https://") || trimmed.startsWith("/");
}

export function WordImageThumb({
  english,
  turkish,
  category,
  imageUrl,
  size = "md",
  className = "",
  fallback = null,
}: {
  english: string;
  turkish?: string | null;
  category?: string | null;
  exampleSentence?: string | null;
  wordId?: string | null;
  imageUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "fill";
  className?: string;
  fallback?: ReactNode;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const validUrl = isSafeImageUrl(imageUrl) ? imageUrl.trim() : null;
  const showImage = Boolean(validUrl && brokenUrl !== validUrl);
  const visual = getWordVisual(english, turkish, category);

  const sizeClass =
    size === "xs"
      ? "w-9 h-9 rounded-lg text-lg"
      : size === "sm"
        ? "w-12 h-12 rounded-xl text-2xl"
        : size === "md"
          ? "w-16 h-16 rounded-2xl text-3xl"
          : size === "lg"
            ? "w-28 h-24 sm:w-36 sm:h-28 rounded-2xl text-5xl"
            : "w-full h-full rounded-xl text-4xl";

  if (showImage) {
    return (
      <div
        className={`${sizeClass} overflow-hidden shrink-0 bg-[#F2EDE2] border border-black/15 flex items-center justify-center relative ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={validUrl!}
          alt={`${english} görseli`}
          className="w-full h-full object-cover block"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={() => setBrokenUrl(validUrl)}
        />
      </div>
    );
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  return (
    <div
      aria-label={`${visual.label} simgesi`}
      style={{
        backgroundColor: visual.bg,
        borderColor: visual.border,
      }}
      className={`${sizeClass} shrink-0 border-2 flex flex-col items-center justify-center gap-0.5 select-none shadow-sm ${className}`}
    >
      <span role="img" aria-hidden="true" className="leading-none">
        {visual.emoji}
      </span>
      {(size === "lg" || size === "fill") && (
        <span className="text-[11px] font-black uppercase tracking-wider text-[#202020]/70">
          {visual.label}
        </span>
      )}
    </div>
  );
}

export default function FlashcardImage({
  english,
  turkish,
  category,
  imageUrl,
  className = "",
}: {
  english: string;
  turkish?: string | null;
  category?: string | null;
  exampleSentence?: string | null;
  flashcardId?: string | null;
  wordId?: string | null;
  imageUrl?: string | null;
  className?: string;
}) {
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
  const validUrl = isSafeImageUrl(imageUrl) ? imageUrl.trim() : null;
  const showImage = Boolean(validUrl && brokenUrl !== validUrl);
  const visual = getWordVisual(english, turkish, category);

  return (
    <div className={`fci-frame ${className}`}>
      {showImage ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={validUrl!}
          alt={`${english} görseli`}
          className="fci-img"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="async"
          onError={() => setBrokenUrl(validUrl)}
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center gap-2 rounded-2xl border-2 select-none"
          style={{
            backgroundColor: visual.bg,
            borderColor: visual.border,
          }}
        >
          <span role="img" aria-hidden="true" className="text-5xl leading-none">
            {visual.emoji}
          </span>
          <span className="text-xs font-black uppercase tracking-wider text-[#202020]/70">
            {visual.label}
          </span>
        </div>
      )}
    </div>
  );
}
