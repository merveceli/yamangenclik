"use client";

import { createContext, useContext } from "react";
import type { GameResult, Word } from "@/games/types";

const ArcadeGameWordsContext = createContext<Word[]>([]);
const ArcadeGameOnResultContext = createContext<((result: GameResult) => void) | null>(null);

export function ArcadeGameWordsProvider({
  words,
  onResult,
  children,
}: {
  words: Word[];
  onResult?: (result: GameResult) => void;
  children: React.ReactNode;
}) {
  return (
    <ArcadeGameWordsContext.Provider value={words}>
      <ArcadeGameOnResultContext.Provider value={onResult ?? null}>
        {children}
      </ArcadeGameOnResultContext.Provider>
    </ArcadeGameWordsContext.Provider>
  );
}

export function useArcadeGameWords(): Word[] {
  return useContext(ArcadeGameWordsContext);
}

export function useArcadeGameOnResult(): ((result: GameResult) => void) | null {
  return useContext(ArcadeGameOnResultContext);
}
