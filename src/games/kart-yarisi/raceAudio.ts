/**
 * Reusable Web Audio API racing sound synthesizer for Kart Yarışı.
 * Zero copyrighted assets, single lazy AudioContext, clean mute & unmount disposal.
 */

export interface RaceAudioController {
  unlock: () => void;
  setMuted: (muted: boolean) => void;
  isMuted: () => boolean;
  setEngineState: (speedRatio: number, turbo: boolean, active: boolean) => void;
  playCountdownBeep: (isGo: boolean) => void;
  playLaneSwitch: () => void;
  playCorrect: (streak: number) => void;
  playWrong: () => void;
  playTurbo: () => void;
  playOvertake: () => void;
  playLapComplete: () => void;
  playFinish: (won: boolean) => void;
  dispose: () => void;
}

const MUTE_STORAGE_KEY = "englishStudio_gameAudioMuted";

function readInitialMuted(): boolean {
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

export function createRaceAudio(): RaceAudioController {
  let ctx: AudioContext | null = null;
  let muted = readInitialMuted();
  let disposed = false;

  // Engine hum continuous nodes (kept muted/silent whenever inactive or muted)
  let engineOscMain: OscillatorNode | null = null;
  let engineOscSub: OscillatorNode | null = null;
  let engineFilter: BiquadFilterNode | null = null;
  let engineGain: GainNode | null = null;
  let engineRunning = false;

  const ensureCtx = (): AudioContext | null => {
    if (disposed || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!ctx || ctx.state === "closed") {
        ctx = new AudioCtx();
        engineRunning = false;
      }
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const ensureEngineNodes = (audioCtx: AudioContext) => {
    if (engineRunning && engineGain && engineOscMain && engineOscSub && engineFilter) {
      return;
    }
    try {
      const oscMain = audioCtx.createOscillator();
      const oscSub = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const gain = audioCtx.createGain();

      oscMain.type = "sawtooth";
      oscMain.frequency.setValueAtTime(68, audioCtx.currentTime);

      oscSub.type = "triangle";
      oscSub.frequency.setValueAtTime(34, audioCtx.currentTime);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(220, audioCtx.currentTime);
      filter.Q.setValueAtTime(1.4, audioCtx.currentTime);

      gain.gain.setValueAtTime(0.0001, audioCtx.currentTime);

      oscMain.connect(filter);
      oscSub.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      oscMain.start();
      oscSub.start();

      engineOscMain = oscMain;
      engineOscSub = oscSub;
      engineFilter = filter;
      engineGain = gain;
      engineRunning = true;
    } catch {
      engineRunning = false;
    }
  };

  const silenceEngineImmediate = () => {
    if (!ctx || !engineGain) return;
    try {
      const now = ctx.currentTime;
      engineGain.gain.cancelScheduledValues(now);
      engineGain.gain.setTargetAtTime(0.0001, now, 0.03);
    } catch {
      // Ignore gain ramp errors
    }
  };

  const tone = (
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    volume: number,
    type: OscillatorType = "triangle",
    slideToFreq?: number
  ) => {
    if (muted || disposed) return;
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    try {
      const start = audioCtx.currentTime + startOffsetSec;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (slideToFreq) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(40, slideToFreq),
          start + durationSec
        );
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.02);
    } catch {
      // Ignore individual oscillator errors
    }
  };

  const noiseBurst = (
    durationSec: number,
    volume: number,
    lowFreq: number,
    highFreq: number
  ) => {
    if (muted || disposed) return;
    const audioCtx = ensureCtx();
    if (!audioCtx) return;
    try {
      const sampleCount = Math.max(1, Math.floor(audioCtx.sampleRate * durationSec));
      const buffer = audioCtx.createBuffer(1, sampleCount, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }

      const source = audioCtx.createBufferSource();
      source.buffer = buffer;

      const filter = audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      const now = audioCtx.currentTime;
      filter.frequency.setValueAtTime(lowFreq, now);
      filter.frequency.exponentialRampToValueAtTime(highFreq, now + durationSec * 0.65);
      filter.Q.setValueAtTime(1.2, now);

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      source.start(now);
      source.stop(now + durationSec + 0.02);
    } catch {
      // Ignore noise buffer errors
    }
  };

  return {
    unlock: () => {
      if (muted || disposed) return;
      ensureCtx();
    },

    setMuted: (nextMuted: boolean) => {
      muted = nextMuted;
      writeMuted(nextMuted);
      if (nextMuted) {
        silenceEngineImmediate();
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
      }
    },

    isMuted: () => muted,

    setEngineState: (speedRatio: number, turbo: boolean, active: boolean) => {
      if (muted || disposed || !active) {
        silenceEngineImmediate();
        return;
      }
      const audioCtx = ctx;
      if (!audioCtx || audioCtx.state !== "running") return;
      ensureEngineNodes(audioCtx);
      if (!engineGain || !engineOscMain || !engineOscSub || !engineFilter) return;

      const clamped = Math.max(0.35, Math.min(2.2, speedRatio));
      const now = audioCtx.currentTime;
      const baseHz = 56 + clamped * 44 + (turbo ? 28 : 0);
      const cutoff = 180 + clamped * 170 + (turbo ? 260 : 0);
      const targetVol = turbo ? 0.032 : Math.min(0.024, 0.012 + clamped * 0.007);

      try {
        engineOscMain.frequency.setTargetAtTime(baseHz, now, 0.08);
        engineOscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.08);
        engineFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
        engineGain.gain.setTargetAtTime(targetVol, now, 0.08);
      } catch {
        // Ignore ramp errors
      }
    },

    playCountdownBeep: (isGo: boolean) => {
      if (isGo) {
        tone(587.33, 0, 0.14, 0.09, "triangle");
        tone(880, 0.05, 0.34, 0.11, "triangle");
        tone(1174.66, 0.11, 0.36, 0.08, "sine");
      } else {
        tone(440, 0, 0.13, 0.08, "triangle", 425);
      }
    },

    playLaneSwitch: () => {
      tone(340, 0, 0.05, 0.04, "sine", 510);
    },

    playCorrect: (streak: number) => {
      const boost = Math.min(Math.max(streak - 1, 0), 6) * 26;
      tone(523.25 + boost, 0, 0.09, 0.095, "triangle");
      tone(659.25 + boost, 0.055, 0.11, 0.095, "triangle");
      tone(783.99 + boost, 0.11, 0.2, 0.11, "sine");
    },

    playWrong: () => {
      tone(220, 0, 0.13, 0.085, "sawtooth", 170);
      tone(155, 0.11, 0.18, 0.075, "triangle", 118);
    },

    playTurbo: () => {
      tone(190, 0, 0.32, 0.075, "sawtooth", 760);
      tone(280, 0.06, 0.42, 0.06, "triangle", 620);
      noiseBurst(0.45, 0.07, 420, 2200);
    },

    playOvertake: () => {
      tone(490, 0, 0.08, 0.045, "sine", 740);
      tone(740, 0.06, 0.1, 0.04, "sine", 520);
    },

    playLapComplete: () => {
      tone(523.25, 0, 0.11, 0.095, "triangle");
      tone(659.25, 0.08, 0.11, 0.095, "triangle");
      tone(783.99, 0.16, 0.13, 0.1, "triangle");
      tone(1046.5, 0.25, 0.32, 0.115, "sine");
    },

    playFinish: (won: boolean) => {
      if (won) {
        tone(523.25, 0, 0.12, 0.1, "triangle");
        tone(659.25, 0.1, 0.12, 0.1, "triangle");
        tone(783.99, 0.2, 0.14, 0.1, "triangle");
        tone(1046.5, 0.32, 0.45, 0.12, "sine");
        tone(1318.5, 0.4, 0.48, 0.075, "sine");
      } else {
        tone(392, 0, 0.18, 0.08, "triangle", 349);
        tone(329.6, 0.17, 0.22, 0.075, "triangle", 261.6);
      }
    },

    dispose: () => {
      if (disposed) return;
      disposed = true;
      silenceEngineImmediate();
      try {
        engineOscMain?.stop();
      } catch {
        // Ignore stop errors
      }
      try {
        engineOscSub?.stop();
      } catch {
        // Ignore stop errors
      }
      engineOscMain = null;
      engineOscSub = null;
      engineFilter = null;
      engineGain = null;
      engineRunning = false;
      if (ctx) {
        const toClose = ctx;
        ctx = null;
        void toClose.close().catch(() => {});
      }
    },
  };
}
