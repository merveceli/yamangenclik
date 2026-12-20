"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Minus,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";
import {
  MASCOT_CATEGORIES,
  MASCOT_MANIFEST,
  MASCOT_STAGE_SIZE,
  type MascotSlot,
} from "@/data/mascotShop";
import type { CalibrationTransform } from "@/components/Mascot";

interface CalibrationPanelProps {
  selectedId: string;
  onSelectId: (id: string) => void;
  transforms: Record<string, CalibrationTransform>;
  onChangeTransform: (id: string, next: CalibrationTransform) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

export default function CalibrationPanel({
  selectedId,
  onSelectId,
  transforms,
  onChangeTransform,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: CalibrationPanelProps) {
  const [slotFilter, setSlotFilter] = useState<MascotSlot | "all">("all");
  const [copied, setCopied] = useState(false);
  const [fallbackJson, setFallbackJson] = useState<string | null>(null);
  const holdTimerRef = useRef<number | null>(null);

  const current = transforms[selectedId] ?? { x: 800, y: 800, scale: 0.6 };

  const filteredItems =
    slotFilter === "all"
      ? MASCOT_MANIFEST
      : MASCOT_MANIFEST.filter((item) => item.slot === slotFilter);

  const nudge = (dx: number, dy: number, dScale = 0) => {
    onChangeTransform(selectedId, {
      x: Math.round(current.x + dx),
      y: Math.round(current.y + dy),
      scale: Number(Math.max(0.1, Math.min(2, current.scale + dScale)).toFixed(3)),
    });
  };

  const startHold = (fn: () => void) => {
    fn();
    let step = 0;
    const tick = () => {
      step += 1;
      fn();
      const delay = step > 8 ? 40 : 90;
      holdTimerRef.current = window.setTimeout(tick, delay);
    };
    holdTimerRef.current = window.setTimeout(tick, 260);
  };

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => stopHold(), []);

  const handleCopyManifest = async () => {
    const output: Record<string, { cx: number; cy: number; w: number }> = {};
    for (const item of MASCOT_MANIFEST) {
      const t = transforms[item.id] ?? {
        x: item.x,
        y: item.y,
        scale: item.scale,
      };
      output[item.id] = {
        cx: Math.round(t.x),
        cy: Math.round(t.y),
        w: Math.round(t.scale * MASCOT_STAGE_SIZE),
      };
    }
    const json = JSON.stringify(output, null, 2);
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
      setFallbackJson(null);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFallbackJson(json);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-[#FF7139]/50 bg-[#202020] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#FF7139]">
          Kalibrasyon modu
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Geri al"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white disabled:opacity-40 hover:bg-[#D95727]"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Yinele"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white disabled:opacity-40 hover:bg-[#D95727]"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopyManifest}
            className="min-h-[44px] px-3 rounded-xl bg-[#FF7139] hover:bg-[#5B4BD6] text-white text-xs font-semibold flex items-center gap-1.5"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Kopyalandı" : "Manifesti kopyala"}
          </button>
        </div>
      </div>

      {/* Slot filter + scrollable item chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSlotFilter("all")}
          className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${
            slotFilter === "all"
              ? "bg-[#FF7139] text-white"
              : "bg-[#202020] text-slate-300"
          }`}
        >
          Tümü
        </button>
        {MASCOT_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSlotFilter(cat.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 ${
              slotFilter === cat.id
                ? "bg-[#FF7139] text-white"
                : "bg-[#202020] text-slate-300"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {filteredItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectId(item.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium shrink-0 border ${
              selectedId === item.id
                ? "bg-[#FF7139] text-[#202020] border-[#FF7139] font-semibold"
                : "bg-[#202020] text-slate-200 border-white/10"
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {/* Live readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 bg-[#202020] px-3 py-2 rounded-xl font-mono">
        <span>x: {Math.round(current.x)}</span>
        <span>y: {Math.round(current.y)}</span>
        <span>scale: {current.scale.toFixed(3)}</span>
      </div>

      {/* Scale slider */}
      <div className="flex items-center gap-3">
        <span className="text-xs text-slate-300 w-12">Ölçek</span>
        <input
          type="range"
          min={0.2}
          max={1.4}
          step={0.005}
          value={current.scale}
          onChange={(e) =>
            onChangeTransform(selectedId, {
              ...current,
              scale: Number(e.target.value),
            })
          }
          aria-label="Eşya ölçeği"
          className="flex-1 accent-[#FF7139]"
        />
      </div>

      {/* Large touch buttons (>= 44x44) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(-2, 0))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Sola taşı"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(0, -2))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Yukarı taşı"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(0, 2))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Aşağı taşı"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(2, 0))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Sağa taşı"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(0, 0, -0.01))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Küçült"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <Minus className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={() => startHold(() => nudge(0, 0, 0.01))}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            aria-label="Büyüt"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#202020] border border-white/10 text-white active:bg-[#FF7139]"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
      </div>

      {fallbackJson && (
        <textarea
          readOnly
          value={fallbackJson}
          rows={6}
          onClick={(e) => (e.target as HTMLTextAreaElement).select()}
          className="w-full rounded-xl bg-[#202020] border border-white/15 p-2.5 text-xs font-mono text-slate-200"
        />
      )}
    </div>
  );
}
