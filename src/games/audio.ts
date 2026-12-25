import type { GameAudio } from "@/games/types";
import { getTtsRateFromPreferences } from "@/lib/preferences";

const MUTE_STORAGE_KEY = "englishStudio_gameAudioMuted";

let sharedAudioCtx: AudioContext | null = null;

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

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume();
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  volume: number,
  type: OscillatorType = "sine"
) {
  try {
    const start = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.01);
  } catch {
    // Ignore individual oscillator errors
  }
}

export function playTapSfx(): void {
  if (readMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone(ctx, 500, 0, 0.045, 0.06, "sine");
}

export function playCorrectSfx(combo = 1): void {
  if (readMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const boost = Math.min(Math.max(combo - 1, 0), 6) * 24;
  scheduleTone(ctx, 523 + boost, 0, 0.09, 0.11, "sine");
  scheduleTone(ctx, 784 + boost, 0.055, 0.16, 0.11, "triangle");
}

export function playWrongSfx(): void {
  if (readMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone(ctx, 250, 0, 0.11, 0.08, "triangle");
  scheduleTone(ctx, 196, 0.08, 0.15, 0.075, "sine");
}

export function playFinishSfx(): void {
  if (readMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  scheduleTone(ctx, 523, 0, 0.11, 0.1, "triangle");
  scheduleTone(ctx, 659, 0.08, 0.11, 0.1, "triangle");
  scheduleTone(ctx, 784, 0.16, 0.24, 0.12, "sine");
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
      if (name === "correct") {
        playCorrectSfx(1);
      } else if (name === "wrong") {
        playWrongSfx();
      } else if (name === "finish") {
        playFinishSfx();
      } else {
        playTapSfx();
      }
    },
  };
}
