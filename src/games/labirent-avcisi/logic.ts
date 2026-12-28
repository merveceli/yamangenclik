import type { Difficulty, Word } from "@/games/types";

export const MAZE_COLS = 11;
export const MAZE_ROWS = 9;
export const TOTAL_MAZE_QUESTIONS = 10;
export const MAX_LIVES = 3;
export const POINTS_PER_CORRECT = 10;

export type RoomId = 0 | 1 | 2 | 3;

export interface Point {
  x: number;
  y: number;
}

export interface RoomRect {
  id: RoomId;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MazeDifficultyConfig {
  playerSpeed: number; // tiles per second
  ghostSpeedRatio: number; // fraction of player speed
  lives: number;
  enemyCount: number;
}

export const MAZE_DIFFICULTY: Record<Difficulty, MazeDifficultyConfig> = {
  easy: { playerSpeed: 4.5, ghostSpeedRatio: 0.44, lives: MAX_LIVES, enemyCount: 2 },
  medium: { playerSpeed: 4.8, ghostSpeedRatio: 0.56, lives: MAX_LIVES, enemyCount: 2 },
  hard: { playerSpeed: 5.1, ghostSpeedRatio: 0.68, lives: MAX_LIVES, enemyCount: 2 },
};

/**
 * 1 = glowing neon wall, 0 = walkable corridor or corner answer room interior.
 * Symmetrical loopable layout (zero dead ends) with roomy 3x2 corner rooms.
 */
export const NEON_MAZE_WALLS: number[][] = [
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
];

export const ANSWER_ROOMS: RoomRect[] = [
  { id: 0, x: 0, y: 0, w: 3, h: 2 }, // Top-left
  { id: 1, x: 8, y: 0, w: 3, h: 2 }, // Top-right
  { id: 2, x: 0, y: 7, w: 3, h: 2 }, // Bottom-left
  { id: 3, x: 8, y: 7, w: 3, h: 2 }, // Bottom-right
];

export const PLAYER_SPAWN: Point = { x: 5, y: 4 };

export const GHOST_SPAWNS: [Point, Point] = [
  { x: 5, y: 1 }, // Pink chaser (top center corridor)
  { x: 5, y: 7 }, // Orange/yellow chaser (bottom center corridor)
];

export function isWall(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= MAZE_COLS || y >= MAZE_ROWS) return true;
  return NEON_MAZE_WALLS[y][x] === 1;
}

export function getRoomAt(x: number, y: number): RoomId | null {
  for (const room of ANSWER_ROOMS) {
    if (x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h) {
      return room.id;
    }
  }
  return null;
}

export function isInsideAnyRoom(x: number, y: number): boolean {
  return getRoomAt(x, y) !== null;
}

/**
 * Shortest-path step via BFS. Optionally avoids walking into corner answer rooms
 * so ghosts patrol corridors naturally and never camp inside answer boxes.
 */
export function bfsNextStep(
  from: Point,
  to: Point,
  avoidRooms = true
): Point {
  if (from.x === to.x && from.y === to.y) return from;
  const visited: boolean[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => false)
  );
  const parent: (Point | null)[][] = Array.from({ length: MAZE_ROWS }, () =>
    Array.from({ length: MAZE_COLS }, () => null)
  );

  const queue: Point[] = [from];
  visited[from.y][from.x] = true;

  const moves = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === to.x && cur.y === to.y) break;

    for (const m of moves) {
      const nx = cur.x + m.dx;
      const ny = cur.y + m.dy;
      if (isWall(nx, ny) || visited[ny][nx]) continue;
      if (avoidRooms && isInsideAnyRoom(nx, ny) && !(nx === to.x && ny === to.y)) {
        continue;
      }
      visited[ny][nx] = true;
      parent[ny][nx] = cur;
      queue.push({ x: nx, y: ny });
    }
  }

  if (!visited[to.y]?.[to.x]) {
    // Fallback: pick any valid adjacent corridor cell
    const options = moves
      .map((m) => ({ x: from.x + m.dx, y: from.y + m.dy }))
      .filter((p) => !isWall(p.x, p.y) && (!avoidRooms || !isInsideAnyRoom(p.x, p.y)));
    return options[0] ?? from;
  }

  let step: Point = to;
  while (parent[step.y]?.[step.x]) {
    const p = parent[step.y][step.x]!;
    if (p.x === from.x && p.y === from.y) {
      return step;
    }
    step = p;
  }
  return from;
}

export interface RoomOption {
  roomId: RoomId;
  word: Word;
  isCorrect: boolean;
}

export interface MazeQuestion {
  id: string;
  target: Word;
  promptPrefix: string;
  promptHighlight: string;
  promptSuffix: string;
  options: [RoomOption, RoomOption, RoomOption, RoomOption];
}

const BACKUP_MAZE_WORDS: Word[] = [
  { id: "mz_b_1", en: "Meaningful", tr: "Anlamlı", category: "2. Ünite" },
  { id: "mz_b_2", en: "Smartboard", tr: "Akıllı tahta", category: "1. Ünite" },
  { id: "mz_b_3", en: "Improve", tr: "Geliştirmek", category: "2. Ünite" },
  { id: "mz_b_4", en: "Delicious", tr: "Lezzetli", category: "5. Ünite" },
  { id: "mz_b_5", en: "Important", tr: "Önemli", category: "1. Ünite" },
  { id: "mz_b_6", en: "Difficult", tr: "Zor", category: "1. Ünite" },
  { id: "mz_b_7", en: "Celebrate", tr: "Kutlamak", category: "5. Ünite" },
  { id: "mz_b_8", en: "Headache", tr: "Baş ağrısı", category: "4. Ünite" },
  { id: "mz_b_9", en: "Healthy", tr: "Sağlıklı", category: "4. Ünite" },
  { id: "mz_b_10", en: "Helpful", tr: "Yardımsever", category: "1. Ünite" },
  { id: "mz_b_11", en: "Honest", tr: "Dürüst", category: "1. Ünite" },
  { id: "mz_b_12", en: "Library", tr: "Kütüphane", category: "1. Ünite" },
];

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function norm(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildMazeQuestions(
  words: Word[],
  distractors: Word[] = [],
  totalCount = TOTAL_MAZE_QUESTIONS,
  isRetry = false
): MazeQuestion[] {
  const cleanPrimary: Word[] = [];
  const seenEn = new Set<string>();
  for (const w of words) {
    const key = norm(w.en);
    if (!key || !w.tr?.trim() || seenEn.has(key)) continue;
    seenEn.add(key);
    cleanPrimary.push(w);
  }

  const poolForDistractors: Word[] = [...cleanPrimary, ...distractors, ...BACKUP_MAZE_WORDS];
  const baseSource = cleanPrimary.length > 0 ? cleanPrimary : BACKUP_MAZE_WORDS;
  const shuffled = shuffleArray(baseSource);

  const selected: Word[] = [];
  if (isRetry) {
    selected.push(...shuffled);
  } else if (shuffled.length >= totalCount) {
    selected.push(...shuffled.slice(0, totalCount));
  } else {
    selected.push(...shuffled);
    let idx = 0;
    while (selected.length < totalCount) {
      const nextItem = shuffled[idx % shuffled.length];
      selected.push({ ...nextItem, id: `${nextItem.id}_r${selected.length}` });
      idx += 1;
    }
  }

  return selected.map((target, qIdx) => {
    const targetEnKey = norm(target.en);
    const targetTrKey = norm(target.tr);
    const usedEn = new Set<string>([targetEnKey]);
    const usedTr = new Set<string>([targetTrKey]);
    const chosen: Word[] = [target];

    for (const cand of shuffleArray(poolForDistractors)) {
      if (chosen.length >= 4) break;
      const ck = norm(cand.en);
      const tk = norm(cand.tr);
      if (!ck || usedEn.has(ck) || (tk && usedTr.has(tk))) continue;
      usedEn.add(ck);
      if (tk) usedTr.add(tk);
      chosen.push(cand);
    }

    const ordered = shuffleArray(chosen);
    const options = ordered.map((w, i) => ({
      roomId: i as RoomId,
      word: w,
      isCorrect: norm(w.en) === targetEnKey,
    })) as [RoomOption, RoomOption, RoomOption, RoomOption];

    return {
      id: `mzq_${qIdx}_${target.id}`,
      target,
      promptPrefix: "Aşağıdakilerden hangisi",
      promptHighlight: `'${target.tr.trim()}'`,
      promptSuffix: "demektir?",
      options,
    };
  });
}
