/**
 * Synthesized Web Audio RPG sound effects for Patron Savaşı.
 * Respects the shared mute flag stored by @/games/audio.
 */

const MUTE_STORAGE_KEY = "englishStudio_gameAudioMuted";

let ctxRef: AudioContext | null = null;

function isAudioMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getCtx(): AudioContext | null {
  if (isAudioMuted()) return null;
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!ctxRef || ctxRef.state === "closed") {
      ctxRef = new AudioCtx();
    }
    if (ctxRef.state === "suspended") {
      void ctxRef.resume();
    }
    return ctxRef;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  delay: number,
  duration: number,
  volume: number,
  type: OscillatorType = "triangle"
) {
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t0 + duration);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  } catch {
    // Ignore transient audio issues
  }
}

function noiseBurst(ctx: AudioContext, delay: number, duration: number, freq: number, volume: number) {
  try {
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(freq, ctx.currentTime + delay);
    filter.Q.setValueAtTime(1.4, ctx.currentTime + delay);

    const gain = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(t0);
  } catch {
    // Ignore noise synthesis failures
  }
}

export function playSwordSlashSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  noiseBurst(ctx, 0, 0.16, 1900, 0.16);
  tone(ctx, 740, 260, 0.01, 0.14, 0.09, "sawtooth");
  tone(ctx, 1320, 980, 0.05, 0.12, 0.06, "triangle");
}

export function playBossHitSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 190, 58, 0, 0.2, 0.18, "sawtooth");
  noiseBurst(ctx, 0, 0.14, 520, 0.14);
  tone(ctx, 540, 680, 0.06, 0.16, 0.08, "triangle");
}

export function playBossAttackSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 210, 92, 0, 0.24, 0.13, "sawtooth");
  noiseBurst(ctx, 0.02, 0.18, 420, 0.12);
}

export function playShieldDamageSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 320, 110, 0, 0.22, 0.16, "square");
  tone(ctx, 140, 62, 0.03, 0.24, 0.15, "triangle");
  noiseBurst(ctx, 0, 0.12, 950, 0.12);
}

export function playVictorySfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 392, 392, 0, 0.14, 0.11, "triangle");
  tone(ctx, 523, 523, 0.12, 0.14, 0.11, "triangle");
  tone(ctx, 659, 659, 0.24, 0.16, 0.12, "triangle");
  tone(ctx, 784, 784, 0.36, 0.42, 0.14, "sine");
  tone(ctx, 523, 523, 0.36, 0.42, 0.07, "triangle");
}

export function playDefeatSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 293, 277, 0, 0.22, 0.11, "triangle");
  tone(ctx, 261, 246, 0.2, 0.24, 0.11, "triangle");
  tone(ctx, 220, 174, 0.42, 0.45, 0.12, "sine");
}

export function playBattleUiSfx(): void {
  const ctx = getCtx();
  if (!ctx) return;
  tone(ctx, 560, 660, 0, 0.055, 0.055, "sine");
}
