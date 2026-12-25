"use client";

import { useEffect, useState } from "react";
import { ImageOff, Sparkles } from "lucide-react";

interface CachedEntry {
  url: string | null;
  alt: string;
}

const clientImageCache = new Map<string, CachedEntry>();
const pendingRequests = new Map<string, Promise<CachedEntry>>();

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
  const key = normalizeWordCacheKey(params.english);
  if (!key) return { url: null, alt: "" };

  if (params.initialUrl) {
    const entry = { url: params.initialUrl, alt: `${params.english} görseli` };
    clientImageCache.set(key, entry);
    return entry;
  }

  const cached = clientImageCache.get(key);
  if (cached) return cached;

  const inflight = pendingRequests.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const res = await fetch("/api/student/flashcards/find-image", {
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
    } finally {
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, promise);
  return promise;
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
  const activeAlt =
    imageUrl?.trim()
      ? `${english} görseli`
      : cached?.alt ||
        (resolved?.key === key ? resolved.alt : `${english} görseli`);
  const hasAttempted =
    Boolean(imageUrl?.trim()) ||
    Boolean(cached) ||
    resolved?.key === key;

  useEffect(() => {
    if (imageUrl?.trim()) {
      clientImageCache.set(key, {
        url: imageUrl.trim(),
        alt: `${english} görseli`,
      });
      return;
    }

    if (clientImageCache.has(key)) {
      return;
    }

    let active = true;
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
  const isLoading = !hasAttempted;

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
          onError={() => setBrokenKey(`${key}::${activeUrl}`)}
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
