import type { GameAudio } from "@/games/types";
import { getTtsRateFromPreferences } from "@/lib/preferences";

const MUTE_STORAGE_KEY = "englishStudio_gameAudioMuted";

function readMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMuted(muted: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
}

function playTone(freq: number, durationSec: number, type: OscillatorType = "sine") {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
  } catch {
    // Ignore audio context errors
  }
}

export function createGameAudio(): GameAudio {
  return {
    isMuted: () => readMuted(),
    setMuted: (muted: boolean) => {
      writeMuted(muted);
      if (muted && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    },
    speak: (text: string) => {
      if (readMuted()) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-GB";
        utterance.rate = getTtsRateFromPreferences();
        window.speechSynthesis.speak(utterance);
      } catch {
        // Silently skip if speech synthesis fails
      }
    },
    sfx: (name) => {
      if (readMuted()) return;
      if (name === "correct") {
        playTone(660, 0.14, "triangle");
      } else if (name === "wrong") {
        playTone(220, 0.18, "sawtooth");
      } else if (name === "finish") {
        playTone(784, 0.22, "triangle");
      } else {
        playTone(440, 0.06, "sine");
      }
    },
  };
}
