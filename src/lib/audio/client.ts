"use client";

import { getTtsRateFromPreferences } from "@/lib/preferences";

const MAX_PRELOADED_AUDIO = 100;
const audioCache = new Map<string, HTMLAudioElement>();

let cachedEnglishVoice: SpeechSynthesisVoice | null = null;
let cachedTurkishVoice: SpeechSynthesisVoice | null = null;
let voicesInitialized = false;
let activeAudio: HTMLAudioElement | null = null;
let playbackToken = 0;

export interface PronunciationCallbacks {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: () => void;
}

function resolveVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return;

  cachedEnglishVoice =
    voices.find((v) => v.lang === "en-US" && v.localService) ??
    voices.find((v) => v.lang === "en-US") ??
    voices.find((v) => v.lang === "en-GB" && v.localService) ??
    voices.find((v) => v.lang === "en-GB") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null;

  cachedTurkishVoice =
    voices.find((v) => v.lang === "tr-TR" && v.localService) ??
    voices.find((v) => v.lang === "tr-TR") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("tr")) ??
    null;
}

export function warmUpSpeechSynthesis(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (voicesInitialized) return;
  voicesInitialized = true;

  resolveVoices();
  window.speechSynthesis.addEventListener("voiceschanged", resolveVoices);
}

/**
 * Removes accidental parenthetical Turkish glosses from English phrases (e.g. "apple (elma)" -> "apple").
 */
export function sanitizeEnglishForSpeech(text: string): string {
  return text
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Immediately stops any currently playing HTMLAudioElement or Web Speech utterance.
 */
export function stopAllPronunciation(): void {
  playbackToken += 1;

  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore media pause edge cases
    }
    activeAudio = null;
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
  }
}

export function preloadWordAudio(urls: Array<string | null | undefined>): void {
  if (typeof window === "undefined") return;

  for (const url of urls) {
    if (!url || audioCache.has(url)) continue;

    if (audioCache.size >= MAX_PRELOADED_AUDIO) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }

    const audio = new Audio();
    audio.preload = "auto";
    audio.src = url;
    audio.load();
    audioCache.set(url, audio);
  }
}

function playServerTts(
  text: string,
  lang: "en" | "tr",
  token: number,
  callbacks?: PronunciationCallbacks,
  fallback?: () => void
): void {
  if (typeof window === "undefined") return;
  const url = `/api/student/tts?lang=${lang}&text=${encodeURIComponent(
    text.slice(0, 180)
  )}`;

  let audio = audioCache.get(url);
  if (!audio) {
    audio = new Audio(url);
    audio.preload = "auto";
    if (audioCache.size >= MAX_PRELOADED_AUDIO) {
      const oldestKey = audioCache.keys().next().value;
      if (oldestKey) audioCache.delete(oldestKey);
    }
    audioCache.set(url, audio);
  }

  activeAudio = audio;
  audio.currentTime = 0;
  audio.onended = () => {
    if (token === playbackToken) {
      activeAudio = null;
      callbacks?.onEnd?.();
    }
  };
  audio.onerror = () => {
    if (token !== playbackToken) return;
    activeAudio = null;
    if (fallback) {
      fallback();
    } else {
      callbacks?.onError?.();
    }
  };

  callbacks?.onStart?.();
  const playPromise = audio.play();
  if (playPromise !== undefined) {
    playPromise.catch(() => {
      if (token !== playbackToken) return;
      activeAudio = null;
      if (fallback) {
        fallback();
      } else {
        callbacks?.onError?.();
      }
    });
  }
}

function speakWithExactVoice(
  text: string,
  lang: "en" | "tr",
  voice: SpeechSynthesisVoice | null,
  token: number,
  callbacks?: PronunciationCallbacks
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return false;
  }

  const synth = window.speechSynthesis;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = lang === "tr" ? "tr-TR" : "en-US";
  utterance.rate =
    lang === "tr" ? 0.96 : getTtsRateFromPreferences();
  if (voice) {
    utterance.voice = voice;
  }

  callbacks?.onStart?.();
  utterance.onend = () => {
    if (token === playbackToken) callbacks?.onEnd?.();
  };
  utterance.onerror = () => {
    if (token === playbackToken) callbacks?.onError?.();
  };

  try {
    synth.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

/**
 * Plays ENGLISH pronunciation ONLY.
 * Stops any prior audio first so EN and TR never overlap.
 * On Turkish mobile devices without an English Web Speech voice, uses /api/student/tts?lang=en.
 */
export function playWordPronunciation(
  text: string,
  audioUrl?: string | null,
  callbacks?: PronunciationCallbacks
): void {
  if (typeof window === "undefined") return;

  const cleanText = sanitizeEnglishForSpeech(text);
  if (!cleanText) return;

  stopAllPronunciation();
  const token = playbackToken;

  const speakEnglishFallback = () => {
    if (token !== playbackToken) return;
    warmUpSpeechSynthesis();
    resolveVoices();

    if (cachedEnglishVoice) {
      const ok = speakWithExactVoice(
        cleanText,
        "en",
        cachedEnglishVoice,
        token,
        callbacks
      );
      if (ok) return;
    }

    // No genuine English voice on device -> use strict English server TTS first
    playServerTts(cleanText, "en", token, callbacks, () => {
      if (token !== playbackToken) return;
      const ok = speakWithExactVoice(cleanText, "en", null, token, callbacks);
      if (!ok) callbacks?.onError?.();
    });
  };

  if (audioUrl) {
    let audio = audioCache.get(audioUrl);
    if (!audio) {
      preloadWordAudio([audioUrl]);
      audio = audioCache.get(audioUrl);
    }

    if (audio) {
      activeAudio = audio;
      audio.currentTime = 0;
      audio.onended = () => {
        if (token === playbackToken) {
          activeAudio = null;
          callbacks?.onEnd?.();
        }
      };
      audio.onerror = () => {
        if (token === playbackToken) {
          activeAudio = null;
          speakEnglishFallback();
        }
      };

      callbacks?.onStart?.();
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          if (token === playbackToken) {
            activeAudio = null;
            speakEnglishFallback();
          }
        });
      }
      return;
    }
  }

  speakEnglishFallback();
}

/**
 * Plays TURKISH pronunciation ONLY when the user explicitly clicks a Turkish audio button.
 */
export function speakTurkishText(
  text: string,
  callbacks?: PronunciationCallbacks
): void {
  if (typeof window === "undefined") return;
  const cleanText = text.trim();
  if (!cleanText) return;

  stopAllPronunciation();
  const token = playbackToken;

  warmUpSpeechSynthesis();
  resolveVoices();

  if (cachedTurkishVoice) {
    const ok = speakWithExactVoice(
      cleanText,
      "tr",
      cachedTurkishVoice,
      token,
      callbacks
    );
    if (ok) return;
  }

  playServerTts(cleanText, "tr", token, callbacks, () => {
    if (token !== playbackToken) return;
    const ok = speakWithExactVoice(cleanText, "tr", null, token, callbacks);
    if (!ok) callbacks?.onError?.();
  });
}
