import type { CrosswordItem } from "@/lib/games/arcade-pack-shared";

export interface PlacedCrosswordWord {
  id: string;
  number: number;
  answer: string; // normalized uppercase A-Z
  displayAnswer: string;
  clue: string;
  row: number;
  col: number;
  direction: "across" | "down";
}

export interface CrosswordGridLayout {
  rows: number;
  cols: number;
  placed: PlacedCrosswordWord[];
  cellNumbers: Record<string, number>;
  solution: Record<string, string>;
}

function normalizeAnswer(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/İ/g, "I")
    .replace(/Ş/g, "S")
    .replace(/Ğ/g, "G")
    .replace(/Ü/g, "U")
    .replace(/Ö/g, "O")
    .replace(/Ç/g, "C")
    .replace(/[^A-Z0-9]/g, "");
}

function keyOf(r: number, c: number): string {
  return `${r},${c}`;
}

export function buildCrosswordLayout(items: CrosswordItem[]): CrosswordGridLayout {
  const cleaned = items
    .map((item) => ({
      id: item.id,
      displayAnswer: item.answer.trim(),
      answer: normalizeAnswer(item.answer),
      clue: item.clue.trim(),
    }))
    .filter((item) => item.answer.length >= 2 && item.clue.length > 0)
    .slice(0, 12)
    .sort((a, b) => b.answer.length - a.answer.length);

  if (cleaned.length === 0) {
    return { rows: 0, cols: 0, placed: [], cellNumbers: {}, solution: {} };
  }

  const grid = new Map<string, string>();
  const rawPlaced: Array<{
    id: string;
    answer: string;
    displayAnswer: string;
    clue: string;
    row: number;
    col: number;
    direction: "across" | "down";
  }> = [];

  const canPlace = (
    word: string,
    row: number,
    col: number,
    dir: "across" | "down",
    requireIntersection: boolean
  ): number => {
    const dr = dir === "down" ? 1 : 0;
    const dc = dir === "across" ? 1 : 0;

    // Cells immediately before start and after end must be empty
    if (grid.has(keyOf(row - dr, col - dc))) return -1;
    if (grid.has(keyOf(row + dr * word.length, col + dc * word.length))) return -1;

    let intersections = 0;
    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const existing = grid.get(keyOf(r, c));
      if (existing) {
        if (existing !== word[i]) return -1;
        intersections += 1;
      } else {
        // Avoid accidental parallel side-by-side touching
        const sideA = grid.get(keyOf(r + dc, c + dr));
        const sideB = grid.get(keyOf(r - dc, c - dr));
        if (sideA || sideB) return -1;
      }
    }

    if (requireIntersection && intersections === 0) return -1;
    return intersections;
  };

  const commit = (
    entry: (typeof cleaned)[number],
    row: number,
    col: number,
    direction: "across" | "down"
  ) => {
    const dr = direction === "down" ? 1 : 0;
    const dc = direction === "across" ? 1 : 0;
    for (let i = 0; i < entry.answer.length; i++) {
      grid.set(keyOf(row + dr * i, col + dc * i), entry.answer[i]);
    }
    rawPlaced.push({
      id: entry.id,
      answer: entry.answer,
      displayAnswer: entry.displayAnswer,
      clue: entry.clue,
      row,
      col,
      direction,
    });
  };

  // Place first (longest) word horizontally at (0, 0)
  commit(cleaned[0], 0, 0, "across");

  let nextFallbackRow = 2;

  for (let wIdx = 1; wIdx < cleaned.length; wIdx++) {
    const entry = cleaned[wIdx];
    let best: {
      row: number;
      col: number;
      dir: "across" | "down";
      score: number;
    } | null = null;

    for (const existing of rawPlaced) {
      const targetDir: "across" | "down" =
        existing.direction === "across" ? "down" : "across";
      const eDr = existing.direction === "down" ? 1 : 0;
      const eDc = existing.direction === "across" ? 1 : 0;
      const tDr = targetDir === "down" ? 1 : 0;
      const tDc = targetDir === "across" ? 1 : 0;

      for (let ei = 0; ei < existing.answer.length; ei++) {
        const er = existing.row + eDr * ei;
        const ec = existing.col + eDc * ei;
        const ch = existing.answer[ei];

        for (let wi = 0; wi < entry.answer.length; wi++) {
          if (entry.answer[wi] !== ch) continue;
          const startR = er - tDr * wi;
          const startC = ec - tDc * wi;
          const inter = canPlace(entry.answer, startR, startC, targetDir, true);
          if (inter > 0) {
            const distPenalty = Math.abs(startR) + Math.abs(startC);
            const score = inter * 100 - distPenalty;
            if (!best || score > best.score) {
              best = { row: startR, col: startC, dir: targetDir, score };
            }
          }
        }
      }
    }

    if (best) {
      commit(entry, best.row, best.col, best.dir);
    } else {
      // Safe fallback row below current grid so no word is ever dropped
      let maxR = nextFallbackRow;
      let minC = 0;
      for (const k of grid.keys()) {
        const [r, c] = k.split(",").map(Number);
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
      }
      const placeRow = maxR + 2;
      commit(entry, placeRow, minC, "across");
      nextFallbackRow = placeRow + 2;
    }
  }

  // Shift coordinates to 0-based bounding box
  let minR = Infinity;
  let maxR = -Infinity;
  let minC = Infinity;
  let maxC = -Infinity;
  for (const k of grid.keys()) {
    const [r, c] = k.split(",").map(Number);
    if (r < minR) minR = r;
    if (r > maxR) maxR = r;
    if (c < minC) minC = c;
    if (c > maxC) maxC = c;
  }

  const shifted = rawPlaced
    .map((p) => ({
      ...p,
      row: p.row - minR,
      col: p.col - minC,
    }))
    .sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));

  const cellNumbers: Record<string, number> = {};
  let nextNum = 1;
  const placed: PlacedCrosswordWord[] = shifted.map((p) => {
    const k = keyOf(p.row, p.col);
    if (!cellNumbers[k]) {
      cellNumbers[k] = nextNum;
      nextNum += 1;
    }
    return {
      ...p,
      number: cellNumbers[k],
    };
  });

  const solution: Record<string, string> = {};
  for (const [k, ch] of grid.entries()) {
    const [r, c] = k.split(",").map(Number);
    solution[keyOf(r - minR, c - minC)] = ch;
  }

  return {
    rows: maxR - minR + 1,
    cols: maxC - minC + 1,
    placed,
    cellNumbers,
    solution,
  };
}

export function buildWordSearchGrid(
  rawWords: string[],
  seed = 1
): {
  size: number;
  grid: string[][];
  targets: Array<{ word: string; display: string; cells: string[] }>;
} {
  const words = Array.from(
    new Map(
      rawWords
        .map((w) => ({
          display: w.trim(),
          word: normalizeAnswer(w),
        }))
        .filter((w) => w.word.length >= 2 && w.word.length <= 12)
        .map((w) => [w.word, w])
    ).values()
  )
    .slice(0, 10)
    .sort((a, b) => b.word.length - a.word.length);

  const longest = words[0]?.word.length ?? 6;
  const size = Math.min(12, Math.max(8, longest + 2));
  const board: string[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => "")
  );

  let rng = (seed * 1664525 + 1013904223) >>> 0;
  const nextRand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 0xffffffff;
  };

  const directions: Array<[number, number]> = [
    [0, 1], // right
    [1, 0], // down
    [1, 1], // diagonal down-right
  ];

  const targets: Array<{ word: string; display: string; cells: string[] }> = [];

  for (const entry of words) {
    let placed = false;
    for (let attempt = 0; attempt < 90 && !placed; attempt++) {
      const [dr, dc] = directions[Math.floor(nextRand() * directions.length)];
      const maxR = dr === 0 ? size - 1 : size - entry.word.length;
      const maxC = dc === 0 ? size - 1 : size - entry.word.length;
      if (maxR < 0 || maxC < 0) continue;
      const r0 = Math.floor(nextRand() * (maxR + 1));
      const c0 = Math.floor(nextRand() * (maxC + 1));

      let ok = true;
      for (let i = 0; i < entry.word.length; i++) {
        const ch = board[r0 + dr * i][c0 + dc * i];
        if (ch && ch !== entry.word[i]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      const cells: string[] = [];
      for (let i = 0; i < entry.word.length; i++) {
        const r = r0 + dr * i;
        const c = c0 + dc * i;
        board[r][c] = entry.word[i];
        cells.push(keyOf(r, c));
      }
      targets.push({ word: entry.word, display: entry.display, cells });
      placed = true;
    }

    if (!placed) {
      // Fallback: place in first empty horizontal slot
      for (let r = 0; r < size && !placed; r++) {
        for (let c = 0; c <= size - entry.word.length && !placed; c++) {
          let ok = true;
          for (let i = 0; i < entry.word.length; i++) {
            const ch = board[r][c + i];
            if (ch && ch !== entry.word[i]) {
              ok = false;
              break;
            }
          }
          if (!ok) continue;
          const cells: string[] = [];
          for (let i = 0; i < entry.word.length; i++) {
            board[r][c + i] = entry.word[i];
            cells.push(keyOf(r, c + i));
          }
          targets.push({ word: entry.word, display: entry.display, cells });
          placed = true;
        }
      }
    }
  }

  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!board[r][c]) {
        board[r][c] = alphabet[Math.floor(nextRand() * alphabet.length)];
      }
    }
  }

  return { size, grid: board, targets };
}
