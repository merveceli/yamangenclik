"use client";

import { Palette } from "lucide-react";
import { GAME_THEMES, type GameThemeId } from "@/lib/games/game-themes";

export interface GameThemePickerProps {
  themeId: GameThemeId;
  onSelect: (next: GameThemeId) => void;
  compact?: boolean;
  tone?: "auto" | "dark" | "light";
  className?: string;
}

export default function GameThemePicker({
  themeId,
  onSelect,
  compact = false,
  tone = "auto",
  className = "",
}: GameThemePickerProps) {
  const toneClass =
    tone === "dark"
      ? "gt-picker--dark"
      : tone === "light"
        ? "gt-picker--light"
        : "gt-picker--auto";

  return (
    <div
      className={`gt-picker ${toneClass} ${compact ? "gt-picker--compact" : ""} ${className}`}
      role="group"
      aria-label="Oyun teması seç"
    >
      <span className="gt-picker-label">
        <Palette className="gt-picker-icon" aria-hidden="true" />
        {!compact && <span>Tema</span>}
      </span>
      <div className="gt-picker-swatches">
        {GAME_THEMES.map((option) => {
          const active = option.id === themeId;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelect(option.id)}
              title={`${option.label} teması`}
              aria-label={`${option.label} teması`}
              aria-pressed={active}
              className={`gt-swatch ${active ? "is-active" : ""}`}
            >
              <span
                className="gt-swatch-dot"
                style={{ background: option.swatch }}
                aria-hidden="true"
              />
              {!compact && (
                <span className="gt-swatch-name">{option.label}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
