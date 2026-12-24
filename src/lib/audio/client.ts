"use client";

import { getTtsRateFromPreferences } from "@/lib/preferences";

const MAX_PRELOADED_AUDIO = 100;
const audioCache = new Map<string, HTMLAudioElement>();

let cachedEnglishVoice: SpeechSynthesisVoice | null = null;
let voicesInitialized = false;

function resolveEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return cachedEnglishVoice;

  cachedEnglishVoice =
    voices.find((v) => v.lang === "en-US" && v.localService) ??
    voices.find((v) => v.lang === "en-US") ??
    voices.find((v) => v.lang.startsWith("en-")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null;

  return cachedEnglishVoice;
}

/**
 * Warms up Web Speech API voice list so the first pronunciation has no cold-start delay.
 */
export function warmUpSpeechSynthesis(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (voicesInitialized) return;
  voicesInitialized = true;

  resolveEnglishVoice();
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    resolveEnglishVoice();
  });
}

/**
 * Preloads MP3 audio URLs into an in-memory HTMLAudioElement cache for instant playback on click.
 */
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

function speakWithWebSpeech(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  const cleanText = text.trim();
  if (!cleanText) return;

  warmUpSpeechSynthesis();
  const synth = window.speechSynthesis;

  // Only cancel when actually speaking/pending; unconditional cancel() can drop or delay utterances.
  if (synth.speaking || synth.pending) {
    synth.cancel();
  }

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.lang = "en-US";
  utterance.rate = getTtsRateFromPreferences();

  const voice = cachedEnglishVoice ?? resolveEnglishVoice();
  if (voice) {
    utterance.voice = voice;
  }

  synth.speak(utterance);
}

/**
 * Plays word pronunciation immediately from preloaded MP3 cache (if available),
 * falling back to Web Speech API without blocking on network requests.
 */
export function playWordPronunciation(
  text: string,
  audioUrl?: string | null
): void {
  if (typeof window === "undefined") return;

  if (audioUrl) {
    let audio = audioCache.get(audioUrl);
    if (!audio) {
      preloadWordAudio([audioUrl]);
      audio = audioCache.get(audioUrl);
    }

    if (audio) {
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise.catch(() => {
          speakWithWebSpeech(text);
        });
      }
      return;
    }
  }

  speakWithWebSpeech(text);
}
