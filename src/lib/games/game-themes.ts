"use client";

import { useCallback, useSyncExternalStore } from "react";

export type GameThemeId = "ocean" | "forest" | "sunset" | "lavender" | "night";

export interface GameThemeOption {
  id: GameThemeId;
  label: string;
  swatch: string;
  accent: string;
  isDark: boolean;
  canvas: {
    skyTop: string;
    skyBottom: string;
    cloudFill: string;
    mazeBg: string;
    mazeWall: string;
    planeTop: string;
    planeBottom: string;
    planeCloudBg: string;
    planeCloudBorder: string;
    planeCloudText: string;
    tokenBg: string;
    tokenBorder: string;
    tokenText: string;
  };
}

export const GAME_THEME_STORAGE_KEY = "puhulingo-game-theme";
export const GAME_THEME_EVENT = "puhulingo:game-theme-change";
export const DEFAULT_GAME_THEME: GameThemeId = "ocean";

export const GAME_THEMES: GameThemeOption[] = [
  {
    id: "ocean",
    label: "Okyanus",
    swatch: "linear-gradient(135deg, #60A5FA 0%, #38BDF8 100%)",
    accent: "#0284C7",
    isDark: false,
    canvas: {
      skyTop: "#0EA5E9",
      skyBottom: "#7DD3FC",
      cloudFill: "rgba(255, 255, 255, 0.35)",
      mazeBg: "#0C2D48",
      mazeWall: "#38BDF8",
      planeTop: "#0284C7",
      planeBottom: "#38BDF8",
      planeCloudBg: "#FFF7ED",
      planeCloudBorder: "#EA580C",
      planeCloudText: "#7C2D12",
      tokenBg: "#0F172A",
      tokenBorder: "#7DD3FC",
      tokenText: "#FFFFFF",
    },
  },
  {
    id: "forest",
    label: "Orman",
    swatch: "linear-gradient(135deg, #34D399 0%, #84CC16 100%)",
    accent: "#15803D",
    isDark: false,
    canvas: {
      skyTop: "#15803D",
      skyBottom: "#4ADE80",
      cloudFill: "rgba(255, 255, 255, 0.28)",
      mazeBg: "#123524",
      mazeWall: "#4ADE80",
      planeTop: "#166534",
      planeBottom: "#65A30D",
      planeCloudBg: "#FEF3C7",
      planeCloudBorder: "#D97706",
      planeCloudText: "#78350F",
      tokenBg: "#14532D",
      tokenBorder: "#BEF264",
      tokenText: "#FFFFFF",
    },
  },
  {
    id: "sunset",
    label: "Gün Batımı",
    swatch: "linear-gradient(135deg, #FB923C 0%, #F472B6 100%)",
    accent: "#EA580C",
    isDark: false,
    canvas: {
      skyTop: "#C2410C",
      skyBottom: "#FDBA74",
      cloudFill: "rgba(255, 247, 237, 0.32)",
      mazeBg: "#431407",
      mazeWall: "#FB923C",
      planeTop: "#EA580C",
      planeBottom: "#F472B6",
      planeCloudBg: "#F0FDFA",
      planeCloudBorder: "#0D9488",
      planeCloudText: "#134E4A",
      tokenBg: "#431407",
      tokenBorder: "#FDE047",
      tokenText: "#FFFFFF",
    },
  },
  {
    id: "lavender",
    label: "Lavanta",
    swatch: "linear-gradient(135deg, #A78BFA 0%, #EC4899 100%)",
    accent: "#7C3AED",
    isDark: false,
    canvas: {
      skyTop: "#6D28D9",
      skyBottom: "#C4B5FD",
      cloudFill: "rgba(255, 255, 255, 0.25)",
      mazeBg: "#2E1065",
      mazeWall: "#A78BFA",
      planeTop: "#7C3AED",
      planeBottom: "#EC4899",
      planeCloudBg: "#FDF2F8",
      planeCloudBorder: "#DB2777",
      planeCloudText: "#831843",
      tokenBg: "#2E1065",
      tokenBorder: "#F9A8D4",
      tokenText: "#FFFFFF",
    },
  },
  {
    id: "night",
    label: "Gece",
    swatch: "linear-gradient(135deg, #1E293B 0%, #4F46E5 100%)",
    accent: "#818CF8",
    isDark: true,
    canvas: {
      skyTop: "#0F172A",
      skyBottom: "#1E293B",
      cloudFill: "rgba(148, 163, 184, 0.16)",
      mazeBg: "#0B1120",
      mazeWall: "#60A5FA",
      planeTop: "#0F172A",
      planeBottom: "#312E81",
      planeCloudBg: "#1E293B",
      planeCloudBorder: "#C5EF54",
      planeCloudText: "#F8FAFC",
      tokenBg: "#1E293B",
      tokenBorder: "#C5EF54",
      tokenText: "#F8FAFC",
    },
  },
];

const THEME_MAP = new Map<GameThemeId, GameThemeOption>(
  GAME_THEMES.map((t) => [t.id, t])
);

export function isValidGameTheme(value: unknown): value is GameThemeId {
  return typeof value === "string" && THEME_MAP.has(value as GameThemeId);
}

export function getGameTheme(id: GameThemeId): GameThemeOption {
  return THEME_MAP.get(id) ?? GAME_THEMES[0];
}

export function readStoredGameTheme(): GameThemeId {
  if (typeof window === "undefined") return DEFAULT_GAME_THEME;
  try {
    const raw = window.localStorage.getItem(GAME_THEME_STORAGE_KEY);
    return isValidGameTheme(raw) ? raw : DEFAULT_GAME_THEME;
  } catch {
    return DEFAULT_GAME_THEME;
  }
}

export function saveGameTheme(next: GameThemeId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GAME_THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  window.dispatchEvent(new CustomEvent<GameThemeId>(GAME_THEME_EVENT, { detail: next }));
}

function subscribeGameTheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleCustom = () => onStoreChange();
  const handleStorage = (event: StorageEvent) => {
    if (event.key === GAME_THEME_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener(GAME_THEME_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(GAME_THEME_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}

export function useGameTheme() {
  const themeId = useSyncExternalStore(
    subscribeGameTheme,
    readStoredGameTheme,
    () => DEFAULT_GAME_THEME
  );

  const setTheme = useCallback((next: GameThemeId) => {
    saveGameTheme(next);
  }, []);

  return {
    themeId,
    theme: getGameTheme(themeId),
    setTheme,
  };
}
