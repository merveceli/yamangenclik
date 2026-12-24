"use client";

import { createContext, useContext } from "react";
import type { Word } from "@/games/types";

const ArcadeGameWordsContext = createContext<Word[]>([]);

export function ArcadeGameWordsProvider({
  words,
  children,
}: {
  words: Word[];
  children: React.ReactNode;
}) {
  return (
    <ArcadeGameWordsContext.Provider value={words}>
      {children}
    </ArcadeGameWordsContext.Provider>
  );
}

export function useArcadeGameWords(): Word[] {
  return useContext(ArcadeGameWordsContext);
}
