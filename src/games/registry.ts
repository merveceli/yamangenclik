import type { GameDefinition } from "@/games/types";

export interface GameRegistryEntry {
  id: string;
  name: string;
  needs: GameDefinition["needs"];
  minItems: number;
  loader: () => Promise<{ default: GameDefinition }>;
}

/**
 * Single-line lazy-loadable game registry.
 * Add new games here when ready.
 */
export const GAME_REGISTRY: GameRegistryEntry[] = [
  { id: "balon-patlat", name: "Balon Patlat", needs: "words", minItems: 6, loader: () => import("@/games/balon-patlat") },
  { id: "kostebek-yakala", name: "Köstebek Yakala", needs: "words", minItems: 10, loader: () => import("@/games/kostebek-yakala") },
  { id: "labirent-avcisi", name: "Labirent Avcısı", needs: "words", minItems: 8, loader: () => import("@/games/labirent-avcisi") },
  { id: "ucak-yolculugu", name: "Uçak Yolculuğu", needs: "words", minItems: 6, loader: () => import("@/games/ucak-yolculugu") },
  { id: "hafiza-kartlari", name: "Hafıza Kartları", needs: "words", minItems: 6, loader: () => import("@/games/hafiza-kartlari") },
  { id: "kacis-odasi", name: "Kaçış Odası", needs: "words", minItems: 6, loader: () => import("@/games/kacis-odasi") },
  { id: "kisa-cevap", name: "Kısa Cevap", needs: "words", minItems: 1, loader: () => import("@/games/kisa-cevap") },
  { id: "blok-cek", name: "Blok Çek", needs: "words", minItems: 1, loader: () => import("@/games/blok-cek") },
  { id: "kart-yarisi", name: "Kart Yarışı", needs: "words", minItems: 3, loader: () => import("@/games/kart-yarisi") },
  { id: "patron-savasi", name: "Patron Savaşı", needs: "words", minItems: 1, loader: () => import("@/games/patron-savasi") },
];

export async function loadGameById(id: string): Promise<GameDefinition | null> {
  const entry = GAME_REGISTRY.find((g) => g.id === id);
  if (!entry) return null;
  const mod = await entry.loader();
  return mod.default;
}
