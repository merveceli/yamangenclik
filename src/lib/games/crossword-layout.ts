import type { CrosswordItem } from "@/lib/games/arcade-pack-shared";

export interface WordSearchTarget {
  word: string;
  display: string;
  cells: string[];
}

export interface WordSearchGridResult {
  size: number;
  grid: string[][];
  targets: WordSearchTarget[];
}

export interface PlacedCrosswordWord {
  id: string;
  number: number;
  direction: "across" | "down";
  row: number;
  col: number;
  answer: string;
  clue: string;
}

export interface CrosswordLayoutResult {
  rows: number;
  cols: number;
  placed: PlacedCrosswordWord[];
  solution: Record<string, string>;
  cellNumbers: Record<string, number>;
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function normalizeWord(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
}

export function buildWordSearchGrid(
  rawWords: string[],
  seed = 1
): WordSearchGridResult {
  const uniqueDisplays: string[] = [];
  const seen = new Set<string>();
  for (const w of rawWords) {
    const clean = w.trim();
    const norm = normalizeWord(clean);
    if (norm.length >= 2 && !seen.has(norm)) {
      seen.add(norm);
      uniqueDisplays.push(clean);
    }
  }

  const longest = uniqueDisplays.reduce(
    (max, w) => Math.max(max, normalizeWord(w).length),
    6
  );
  const size = Math.max(8, Math.min(14, longest + 2));
  const grid: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => "")
  );

  let state = Math.abs(seed * 9301 + 49297) % 233280;
  const nextRand = () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };

  const directions: Array<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [-1, 1],
  ];

  const targets: WordSearchTarget[] = [];
  const sorted = [...uniqueDisplays].sort(
    (a, b) => normalizeWord(b).length - normalizeWord(a).length
  );

  for (const display of sorted) {
    const word = normalizeWord(display);
    if (word.length > size) continue;

    let placedCells: string[] | null = null;
    for (let attempt = 0; attempt < 80; attempt++) {
      const [dr, dc] = directions[Math.floor(nextRand() * directions.length)];
      const startRow = Math.floor(nextRand() * size);
      const startCol = Math.floor(nextRand() * size);
      const endRow = startRow + dr * (word.length - 1);
      const endCol = startCol + dc * (word.length - 1);
      if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;

      let fits = true;
      const cells: string[] = [];
      for (let i = 0; i < word.length; i++) {
        const r = startRow + dr * i;
        const c = startCol + dc * i;
        const existing = grid[r][c];
        if (existing !== "" && existing !== word[i]) {
          fits = false;
          break;
        }
        cells.push(`${r},${c}`);
      }
      if (fits) {
        for (let i = 0; i < word.length; i++) {
          const r = startRow + dr * i;
          const c = startCol + dc * i;
          grid[r][c] = word[i];
        }
        placedCells = cells;
        break;
      }
    }

    if (placedCells) {
      targets.push({ word, display, cells: placedCells });
    }
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) {
        grid[r][c] = ALPHABET[Math.floor(nextRand() * ALPHABET.length)];
      }
    }
  }

  return { size, grid, targets };
}

export function buildCrosswordLayout(
  items: CrosswordItem[]
): CrosswordLayoutResult {
  const valid = items
    .map((item) => ({
      id: item.id,
      clue: item.clue,
      answer: normalizeWord(item.answer),
    }))
    .filter((item) => item.answer.length >= 2)
    .slice(0, 12);

  if (valid.length === 0) {
    return { rows: 0, cols: 0, placed: [], solution: {}, cellNumbers: {} };
  }

  type Placement = {
    id: string;
    clue: string;
    answer: string;
    row: number;
    col: number;
    direction: "across" | "down";
  };

  const placements: Placement[] = [];
  const occupied = new Map<string, string>();

  const sorted = [...valid].sort((a, b) => b.answer.length - a.answer.length);
  const first = sorted[0];
  placements.push({
    ...first,
    row: 0,
    col: 0,
    direction: "across",
  });
  for (let i = 0; i < first.answer.length; i++) {
    occupied.set(`0,${i}`, first.answer[i]);
  }

  const canPlace = (
    answer: string,
    row: number,
    col: number,
    direction: "across" | "down"
  ): boolean => {
    const dr = direction === "down" ? 1 : 0;
    const dc = direction === "across" ? 1 : 0;
    for (let i = 0; i < answer.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = occupied.get(`${r},${c}`);
      if (existing && existing !== answer[i]) return false;
    }
    return true;
  };

  for (let idx = 1; idx < sorted.length; idx++) {
    const item = sorted[idx];
    let placed = false;

    outer: for (const prev of placements) {
      const nextDir = prev.direction === "across" ? "down" : "across";
      const pDr = prev.direction === "down" ? 1 : 0;
      const pDc = prev.direction === "across" ? 1 : 0;
      const nDr = nextDir === "down" ? 1 : 0;
      const nDc = nextDir === "across" ? 1 : 0;

      for (let i = 0; i < prev.answer.length; i++) {
        const ch = prev.answer[i];
        for (let j = 0; j < item.answer.length; j++) {
          if (item.answer[j] !== ch) continue;
          const r = prev.row + pDr * i - nDr * j;
          const c = prev.col + pDc * i - nDc * j;
          if (canPlace(item.answer, r, c, nextDir)) {
            placements.push({
              ...item,
              row: r,
              col: c,
              direction: nextDir,
            });
            for (let k = 0; k < item.answer.length; k++) {
              occupied.set(`${r + nDr * k},${c + nDc * k}`, item.answer[k]);
            }
            placed = true;
            break outer;
          }
        }
      }
    }

    if (!placed) {
      let maxRow = 0;
      for (const key of occupied.keys()) {
        const r = Number(key.split(",")[0]);
        if (r > maxRow) maxRow = r;
      }
      const nextRow = maxRow + 2;
      placements.push({
        ...item,
        row: nextRow,
        col: 0,
        direction: "across",
      });
      for (let k = 0; k < item.answer.length; k++) {
        occupied.set(`${nextRow},${k}`, item.answer[k]);
      }
    }
  }

  let minRow = Infinity;
  let maxRow = -Infinity;
  let minCol = Infinity;
  let maxCol = -Infinity;
  for (const key of occupied.keys()) {
    const [r, c] = key.split(",").map(Number);
    minRow = Math.min(minRow, r);
    maxRow = Math.max(maxRow, r);
    minCol = Math.min(minCol, c);
    maxCol = Math.max(maxCol, c);
  }

  const solution: Record<string, string> = {};
  for (const [key, val] of occupied.entries()) {
    const [r, c] = key.split(",").map(Number);
    solution[`${r - minRow},${c - minCol}`] = val;
  }

  const normalizedPlacements = placements
    .map((p) => ({
      ...p,
      row: p.row - minRow,
      col: p.col - minCol,
    }))
    .sort((a, b) => a.row - b.row || a.col - b.col);

  const cellNumbers: Record<string, number> = {};
  let nextNum = 1;
  const placed: PlacedCrosswordWord[] = normalizedPlacements.map((p) => {
    const startKey = `${p.row},${p.col}`;
    let number = cellNumbers[startKey];
    if (!number) {
      number = nextNum++;
      cellNumbers[startKey] = number;
    }
    return {
      id: p.id,
      number,
      direction: p.direction,
      row: p.row,
      col: p.col,
      answer: p.answer,
      clue: p.clue,
    };
  });

  return {
    rows: maxRow - minRow + 1,
    cols: maxCol - minCol + 1,
    placed,
    solution,
    cellNumbers,
  };
}
