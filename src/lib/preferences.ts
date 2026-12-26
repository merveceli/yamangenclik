"use client";

export type TtsSpeed = "slow" | "normal";
export type UiTheme = "cream" | "soft" | "contrast";
export type UiFontSize = "normal" | "large" | "xlarge";

export interface StudentPreferences {
  soundEffects: boolean;
  ttsSpeed: TtsSpeed;
  theme: UiTheme;
  fontSize: UiFontSize;
  avatarUrl?: string | null;
}

export const DEFAULT_PREFERENCES: StudentPreferences = {
  soundEffects: true,
  ttsSpeed: "normal",
  theme: "cream",
  fontSize: "normal",
};

const PREFS_STORAGE_KEY = "yaman_student_prefs_v1";
const GAME_MUTE_KEY = "englishStudio_gameAudioMuted";

export function normalizePreferences(
  input: Partial<StudentPreferences> | null | undefined
): StudentPreferences {
  return {
    soundEffects:
      typeof input?.soundEffects === "boolean"
        ? input.soundEffects
        : DEFAULT_PREFERENCES.soundEffects,
    ttsSpeed: input?.ttsSpeed === "slow" ? "slow" : "normal",
    theme:
      input?.theme === "soft" || rawTheme(input?.theme)
        ? (input?.theme as UiTheme)
        : "cream",
    fontSize:
      input?.fontSize === "large" || input?.fontSize === "xlarge"
        ? input.fontSize
        : "normal",
    ...(typeof input?.avatarUrl === "string" && input.avatarUrl.trim()
      ? { avatarUrl: input.avatarUrl.trim() }
      : {}),
  };
}

function rawTheme(t: unknown): boolean {
  return t === "soft" || t === "contrast";
}

export function readStoredPreferences(): StudentPreferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    return normalizePreferences(JSON.parse(raw) as Partial<StudentPreferences>);
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function applyPreferencesToDocument(prefs: StudentPreferences): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-yg-theme", prefs.theme);
  root.setAttribute("data-yg-font", prefs.fontSize);
}

export function writeStoredPreferences(prefs: StudentPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    // Keep arcade games mute flag in sync
    window.localStorage.setItem(GAME_MUTE_KEY, prefs.soundEffects ? "0" : "1");
  } catch {
    // Ignore storage errors
  }
  applyPreferencesToDocument(prefs);
}

export function getTtsRateFromPreferences(): number {
  const prefs = readStoredPreferences();
  return prefs.ttsSpeed === "slow" ? 0.72 : 0.95;
}

export function isSoundEffectsEnabled(): boolean {
  return readStoredPreferences().soundEffects;
}

export function playUiChime(kind: "tap" | "buy" | "equip" = "tap"): void {
  if (typeof window === "undefined") return;
  if (!isSoundEffectsEnabled()) return;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (kind === "buy") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.11, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
      return;
    }

    if (kind === "equip") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.setValueAtTime(783.99, ctx.currentTime + 0.06);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.18);
      return;
    }

    osc.type = "sine";
    osc.frequency.setValueAtTime(480, ctx.currentTime);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.09);
  } catch {
    // Ignore audio context errors
  }
}
