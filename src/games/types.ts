export type Difficulty = "easy" | "medium" | "hard";

export interface Word {
  id: string;
  en: string;
  tr: string;
  category: string;
  imageKey?: string;
  imageUrl?: string | null;
  emoji?: string;
  alts?: string[];
}

export interface Sentence {
  id: string;
  words: string[];
  tr: string;
  alts?: string[][];
}

export type GameNeeds = "words" | "sentences" | "images";

export interface GameResult {
  correct: number;
  wrong: number;
  wrongItemIds: string[];
  score: number;
  durationMs: number;
}

export interface GameReward {
  stars: number;
  xp: number;
}

export interface GameAudio {
  speak: (text: string) => void;
  sfx: (name: "correct" | "wrong" | "click" | "finish") => void;
  isMuted: () => boolean;
  setMuted: (muted: boolean) => void;
}

export interface GameMascot {
  baseSrc: string;
  happySrc: string;
  thinkingSrc: string;
  celebratingSrc: string;
}

export interface GameContext<TItem = Word | Sentence> {
  items: TItem[];
  difficulty: Difficulty;
  onFinish: (result: GameResult) => void;
  audio: GameAudio;
  mascot: GameMascot;
}

export interface GameDefinition {
  id: string;
  name: string;
  needs: GameNeeds;
  minItems: number;
  steps: [string, string, string];
  start: (ctx: GameContext) => void;
}

export const GAME_MASCOT_ASSETS: GameMascot = {
  baseSrc: "/masqot/owl_base.png",
  happySrc: "/masqot/owl_happy.png",
  thinkingSrc: "/masqot/owl_thinking.png",
  celebratingSrc: "/masqot/owl_celebrating.png",
};
