import type { Difficulty, Word } from "@/games/types";

export interface MazeCell {
  top: boolean;
  right: boolean;
  bottom: boolean;
  left: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface MazeDifficultyConfig {
  size: number;
  enemyCount: number;
  enemySpeedRatio: number;
  lives: number;
}

export const MAZE_DIFFICULTY: Record<Difficulty, MazeDifficultyConfig> = {
  easy: { size: 7, enemyCount: 1, enemySpeedRatio: 0.7, lives: 5 },
  medium: { size: 9, enemyCount: 1, enemySpeedRatio: 0.85, lives: 3 },
  hard: { size: 11, enemyCount: 2, enemySpeedRatio: 0.9, lives: 3 },
};

export const TOTAL_MAZE_QUESTIONS = 8;

export function generateMaze(size: number): MazeCell[][] {
  const grid: MazeCell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      top: true,
      right: true,
      bottom: true,
      left: true,
    }))
  );
  const visited: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const stack: Point[] = [{ x: 0, y: 0 }];
  visited[0][0] = true;

  const dirs = [
    { dx: 0, dy: -1, wall: "top" as const, opp: "bottom" as const },
    { dx: 1, dy: 0, wall: "right" as const, opp: "left" as const },
    { dx: 0, dy: 1, wall: "bottom" as const, opp: "top" as const },
    { dx: -1, dy: 0, wall: "left" as const, opp: "right" as const },
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = dirs
      .map((d) => ({
        nx: cur.x + d.dx,
        ny: cur.y + d.dy,
        wall: d.wall,
        opp: d.opp,
      }))
      .filter(
        ({ nx, ny }) =>
          nx >= 0 && ny >= 0 && nx < size && ny < size && !visited[ny][nx]
      );

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
    grid[cur.y][cur.x][pick.wall] = false;
    grid[pick.ny][pick.nx][pick.opp] = false;
    visited[pick.ny][pick.nx] = true;
    stack.push({ x: pick.nx, y: pick.ny });
  }

  return grid;
}

export function bfsNextStep(
  maze: MazeCell[][],
  from: Point,
  to: Point
): Point {
  if (from.x === to.x && from.y === to.y) return from;
  const size = maze.length;
  const visited: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );
  const parent: (Point | null)[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );

  const queue: Point[] = [from];
  visited[from.y][from.x] = true;

  const moves = [
    { dx: 0, dy: -1, wall: "top" as const },
    { dx: 1, dy: 0, wall: "right" as const },
    { dx: 0, dy: 1, wall: "bottom" as const },
    { dx: -1, dy: 0, wall: "left" as const },
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === to.x && cur.y === to.y) break;

    for (const m of moves) {
      if (maze[cur.y][cur.x][m.wall]) continue;
      const nx = cur.x + m.dx;
      const ny = cur.y + m.dy;
      if (nx < 0 || ny < 0 || nx >= size || ny >= size || visited[ny][nx]) {
        continue;
      }
      visited[ny][nx] = true;
      parent[ny][nx] = cur;
      queue.push({ x: nx, y: ny });
    }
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

export interface WordToken {
  word: Word;
  isCorrect: boolean;
  pos: Point;
  collected: boolean;
}

export function getCornerPositions(size: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: size - 1, y: 0 },
    { x: 0, y: size - 1 },
    { x: size - 1, y: size - 1 },
  ];
}
