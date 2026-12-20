"use client";

import React, { useSyncExternalStore } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { TR } from "@/content/tr";

export function CampusCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-crisp)] shadow-[var(--shadow-card)] ${className}`}
    >
      {children}
    </div>
  );
}

export function CampusBadge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "red" | "green" | "amber" | "purple";
  className?: string;
}) {
  const toneClass = {
    neutral: "bg-[var(--bg-subtle)] text-[var(--text-primary)] border-[var(--border-crisp)]",
    red: "bg-[var(--school-red-soft)] text-[#FF8A95] border-[var(--school-red)]/40",
    green: "bg-[var(--logo-green-soft)] text-[#6EE787] border-[var(--logo-green)]/45",
    amber: "bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/40",
    purple: "bg-[#C5EF54]/15 text-[#C4B5FD] border-[#C5EF54]/40",
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[13px] font-bold leading-none ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}

export function CampusButton({
  children,
  variant = "primary",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "green" | "ghost";
}) {
  const variantClass = {
    primary:
      "bg-[var(--school-red)] hover:bg-[var(--school-red-hover)] text-white border border-black/15 shadow-[0_2px_0_rgba(17,24,39,0.2)]",
    green:
      "bg-[var(--logo-green)] hover:bg-[var(--logo-green-hover)] text-white border border-black/15 shadow-[0_2px_0_rgba(17,24,39,0.2)]",
    secondary:
      "bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] border border-[var(--border-strong)] shadow-[0_2px_0_rgba(17,24,39,0.08)]",
    ghost:
      "bg-transparent hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] border border-transparent",
  }[variant];

  return (
    <button
      {...props}
      className={`min-h-[44px] px-5 py-2.5 rounded-[var(--radius-md)] font-bold text-[15px] inline-flex items-center justify-center gap-2 transition-all active:translate-y-[1px] disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${variantClass} ${className}`}
    >
      {children}
    </button>
  );
}

export function CampusProgressBar({
  value,
  max,
  tone = "green",
  className = "",
}: {
  value: number;
  max: number;
  tone?: "green" | "red" | "purple";
  className?: string;
}) {
  const safeMax = Math.max(1, max);
  const pct = Math.min(100, Math.max(0, Math.round((value / safeMax) * 100)));
  const fillColor = {
    green: "bg-[var(--logo-green)]",
    red: "bg-[var(--school-red)]",
    purple: "bg-[var(--owl-purple)]",
  }[tone];

  return (
    <div
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      className={`w-full h-3.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-crisp)] overflow-hidden p-0.5 ${className}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillColor}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

const SOUND_STORAGE_KEY = "yd_sound_enabled";

function subscribeSound(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("yd-sound-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("yd-sound-change", callback);
  };
}

function getSoundSnapshot() {
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function getSoundServerSnapshot() {
  return false;
}

/**
 * Ses efektleri ve müzik varsayılan KAPALI (sınıf içi kullanım).
 */
export function SoundToggle({ className = "" }: { className?: string }) {
  const enabled = useSyncExternalStore(
    subscribeSound,
    getSoundSnapshot,
    getSoundServerSnapshot
  );

  function toggle() {
    const next = !enabled;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event("yd-sound-change"));
    } catch {
      // ignore
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={TR.sound.ariaLabel}
      className={`min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-[var(--radius-md)] border text-[14px] font-bold inline-flex items-center gap-2 transition cursor-pointer ${
        enabled
          ? "bg-[var(--logo-green-soft)] border-[var(--logo-green)] text-[#6EE787]"
          : "bg-[var(--bg-surface)] border-[var(--border-crisp)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
      } ${className}`}
    >
      {enabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
      <span className="hidden sm:inline">
        {enabled ? TR.sound.onLabel : TR.sound.offLabel}
      </span>
    </button>
  );
}
