"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CurriculumWord } from "@/data/curriculum";

const WEAK_WORDS_KEY = "weakWords";
const LOCAL_STATS_KEY = "localGameStats";

export interface LocalGameStats {
  gamesPlayed: number;
  totalCorrect: number;
  totalWrong: number;
  totalPoints: number;
  stars: number;
}

const DEFAULT_STATS: LocalGameStats = {
  gamesPlayed: 0,
  totalCorrect: 0,
  totalWrong: 0,
  totalPoints: 0,
  stars: 0,
};

let cachedEnglishVoice: SpeechSynthesisVoice | null = null;
let speakTimer: number | null = null;

function resolveEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return cachedEnglishVoice;

  cachedEnglishVoice =
    voices.find((v) => v.lang === "en-US" && v.localService) ??
    voices.find((v) => v.lang === "en-US") ??
    voices.find((v) => v.lang === "en-GB") ??
    voices.find((v) => v.lang.startsWith("en")) ??
    null;

  return cachedEnglishVoice;
}

export function speakEnglish(text: string, rate = 1): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }

  const cleanText = text.trim();
  if (!cleanText) return false;

  const synth = window.speechSynthesis;
  if (speakTimer !== null) {
    window.clearTimeout(speakTimer);
    speakTimer = null;
  }

  const runSpeak = () => {
    try {
      synth.resume();
      const utterance = new SpeechSynthesisUtterance(cleanText);
      const voice = resolveEnglishVoice();
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = "en-US";
      }
      utterance.rate = rate;
      utterance.pitch = 1;
      synth.speak(utterance);
    } catch {
      // Ignore transient browser speech errors
    }
  };

  if (synth.speaking || synth.pending) {
    synth.cancel();
    speakTimer = window.setTimeout(runSpeak, 35);
  } else {
    runSpeak();
  }

  return true;
}

export function readLocalGameStats(): LocalGameStats {
  if (typeof window === "undefined") return DEFAULT_STATS;
  try {
    const raw = window.localStorage.getItem(LOCAL_STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<LocalGameStats>;
    return {
      gamesPlayed: Number(parsed.gamesPlayed ?? 0),
      totalCorrect: Number(parsed.totalCorrect ?? 0),
      totalWrong: Number(parsed.totalWrong ?? 0),
      totalPoints: Number(parsed.totalPoints ?? 0),
      stars: Number(parsed.stars ?? 0),
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function recordLocalGameSession(
  correctCount: number,
  wrongCount: number
): LocalGameStats {
  const current = readLocalGameStats();
  const points = correctCount * 10;
  const starsEarned = correctCount > 0 ? Math.max(1, Math.floor(correctCount / 2)) : 0;
  const updated: LocalGameStats = {
    gamesPlayed: current.gamesPlayed + 1,
    totalCorrect: current.totalCorrect + correctCount,
    totalWrong: current.totalWrong + wrongCount,
    totalPoints: current.totalPoints + points,
    stars: current.stars + starsEarned,
  };
  try {
    window.localStorage.setItem(LOCAL_STATS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

function readWeakWords(): string[] {
  try {
    const stored = window.localStorage.getItem(WEAK_WORDS_KEY);
    if (!stored) return [];
    const parsed: unknown = JSON.parse(stored);
    if (
      Array.isArray(parsed) &&
      parsed.every((id): id is string => typeof id === "string")
    ) {
      return [...new Set(parsed)];
    }
  } catch {
    // Ignore invalid storage
  }
  return [];
}

export function useLearningEngine() {
  const [weakWords, setWeakWords] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const weakWordsRef = useRef<string[]>([]);

  useEffect(() => {
    let handleVoicesChanged: (() => void) | undefined;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      resolveEnglishVoice();
      handleVoicesChanged = () => {
        resolveEnglishVoice();
      };
      window.speechSynthesis.addEventListener(
        "voiceschanged",
        handleVoicesChanged
      );
    }

    const timer = window.setTimeout(() => {
      const savedWords = readWeakWords();
      weakWordsRef.current = savedWords;
      setWeakWords(savedWords);
      setReady(true);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      if (handleVoicesChanged && "speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener(
          "voiceschanged",
          handleVoicesChanged
        );
      }
    };
  }, []);

  const selectQuestions = useCallback(
    (pool: CurriculumWord[], limit: number): CurriculumWord[] => {
      const weakIds = new Set(weakWords);
      const weakPool = shuffle(pool.filter((item) => weakIds.has(item.id)));
      const weakCount = weakPool.length
        ? Math.min(weakPool.length, Math.ceil(limit * 0.3))
        : 0;
      const selectedWeak = weakPool.slice(0, weakCount);
      const selectedIds = new Set(selectedWeak.map((item) => item.id));
      const remaining = shuffle(pool.filter((item) => !selectedIds.has(item.id)));
      return [...selectedWeak, ...remaining.slice(0, Math.max(0, limit - weakCount))];
    },
    [weakWords]
  );

  const recordAnswer = useCallback(
    (wordId: string, isCorrect: boolean, wasWeakAtStart: boolean) => {
      const next = new Set(weakWordsRef.current);
      if (isCorrect && wasWeakAtStart) {
        next.delete(wordId);
      } else if (!isCorrect) {
        next.add(wordId);
      }

      const updated = [...next];
      weakWordsRef.current = updated;
      setWeakWords(updated);
      try {
        window.localStorage.setItem(WEAK_WORDS_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
    },
    []
  );

  const speak = useCallback((text: string, rate = 1) => {
    return speakEnglish(text, rate);
  }, []);

  return { weakWords, ready, selectQuestions, recordAnswer, speak };
}
