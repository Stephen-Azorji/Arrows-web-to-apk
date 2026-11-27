import {
  ArrowPiece,
  DifficultyTier,
  Direction,
  LevelConfig,
  PathResult,
  TileType,
  Waypoint,
} from './types';

export const DIRECTION_DELTAS: Record<Direction, { dr: number; dc: number }> = {
  UP: { dr: -1, dc: 0 },
  RIGHT: { dr: 0, dc: 1 },
  DOWN: { dr: 1, dc: 0 },
  LEFT: { dr: 0, dc: -1 },
};

export const DIRECTION_ROTATION_DEG: Record<Direction, number> = {
  UP: 0,
  RIGHT: 90,
  DOWN: 180,
  LEFT: 270,
};

export function reflectDirection(dir: Direction, tile: 'DEFLECT_NE' | 'DEFLECT_NW'): Direction {
  if (tile === 'DEFLECT_NE') {
    // '/' mirror: UP<->RIGHT, DOWN<->LEFT
    switch (dir) {
      case 'UP':
        return 'RIGHT';
      case 'RIGHT':
        return 'UP';
      case 'DOWN':
        return 'LEFT';
      case 'LEFT':
        return 'DOWN';
    }
  } else {
    // '\' mirror: UP<->LEFT, DOWN<->RIGHT
    switch (dir) {
      case 'UP':
        return 'LEFT';
      case 'LEFT':
        return 'UP';
      case 'DOWN':
        return 'RIGHT';
      case 'RIGHT':
        return 'DOWN';
    }
  }
}

/**
 * Checks whether LOCK gates are currently active on the board.
 * Locks remain closed while any KEY arrow is still on the board.
 */
export function areLocksActive(arrows: ArrowPiece[]): boolean {
  return arrows.some((a) => a.variant === 'KEY');
}

/**
 * Traces the full movement path of an arrow from its current cell until it
 * either exits the board or hits a blocking arrow, wall, active lock, or loop.
 */
export function traceArrowPath(
  arrow: ArrowPiece,
  allArrows: ArrowPiece[],
  tiles: TileType[][],
  gridSize: number,
  forceLocksActive?: boolean
): PathResult {
  const locksActive = forceLocksActive !== undefined ? forceLocksActive : areLocksActive(allArrows);
  const arrowMap = new Map<string, ArrowPiece>();
  for (const a of allArrows) {
    if (a.id !== arrow.id) {
      arrowMap.set(`${a.r},${a.c}`, a);
    }
  }

  let r = arrow.r;
  let c = arrow.c;
  let dir = arrow.dir;

  const waypoints: Waypoint[] = [{ r, c, dir }];
  const visited = new Set<string>([`${r},${c},${dir}`]);

  const maxSteps = gridSize * gridSize * 4 + 4;
  for (let step = 0; step < maxSteps; step++) {
    const { dr, dc } = DIRECTION_DELTAS[dir];
    const nr = r + dr;
    const nc = c + dc;

    // Exited the board cleanly!
    if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) {
      waypoints.push({ r: nr, c: nc, dir });
      return { canExit: true, waypoints };
    }

    // Check collision with another arrow
    const blockerArrow = arrowMap.get(`${nr},${nc}`);
    if (blockerArrow) {
      return {
        canExit: false,
        waypoints,
        blockedAt: {
          r: nr,
          c: nc,
          reason: 'ARROW',
          blockerArrowId: blockerArrow.id,
        },
      };
    }

    // Check tile collision or deflection
    const tile = tiles[nr][nc];
    if (tile === 'WALL') {
      return {
        canExit: false,
        waypoints,
        blockedAt: { r: nr, c: nc, reason: 'WALL' },
      };
    }

    if (tile === 'LOCK' && locksActive) {
      return {
        canExit: false,
        waypoints,
        blockedAt: { r: nr, c: nc, reason: 'LOCK' },
      };
    }

    let nextDir = dir;
    if (tile === 'DEFLECT_NE' || tile === 'DEFLECT_NW') {
      nextDir = reflectDirection(dir, tile);
    }

    const stateKey = `${nr},${nc},${nextDir}`;
    if (visited.has(stateKey)) {
      return {
        canExit: false,
        waypoints,
        blockedAt: { r: nr, c: nc, reason: 'LOOP' },
      };
    }

    visited.add(stateKey);
    waypoints.push({ r: nr, c: nc, dir: nextDir });
    r = nr;
    c = nc;
    dir = nextDir;
  }

  return {
    canExit: false,
    waypoints,
    blockedAt: { r, c, reason: 'LOOP' },
  };
}

/**
 * Returns all arrows currently able to exit the board cleanly.
 */
export function findValidMoves(
  arrows: ArrowPiece[],
  tiles: TileType[][],
  gridSize: number
): ArrowPiece[] {
  return arrows.filter((a) => traceArrowPath(a, arrows, tiles, gridSize).canExit);
}

/**
 * Verifies if a board state is 100% solvable and returns a full solution sequence.
 * Removing a clear arrow only ever opens paths and unlocks gates, so greedy
 * topological peeling is exact for solvability.
 */
export function solveBoard(
  initialArrows: ArrowPiece[],
  tiles: TileType[][],
  gridSize: number
): { solvable: boolean; solutionOrder: string[]; initialFreeCount: number } {
  let remaining = [...initialArrows];
  const solutionOrder: string[] = [];
  let initialFreeCount = 0;

  while (remaining.length > 0) {
    // Prefer KEY arrows when available so locks open naturally
    const valid = findValidMoves(remaining, tiles, gridSize);
    if (solutionOrder.length === 0) {
      initialFreeCount = valid.length;
    }
    if (valid.length === 0) {
      return { solvable: false, solutionOrder, initialFreeCount };
    }
    const chosen = valid.find((a) => a.variant === 'KEY') ?? valid[0];
    solutionOrder.push(chosen.id);
    remaining = remaining.filter((a) => a.id !== chosen.id);
  }

  return { solvable: true, solutionOrder, initialFreeCount };
}

/**
 * Picks the best hint arrow for the current board state.
 * Prioritizes KEY arrows if locks exist, or arrows that unblock the most other arrows.
 */
export function getBestHintArrow(
  arrows: ArrowPiece[],
  tiles: TileType[][],
  gridSize: number
): { arrow: ArrowPiece; path: PathResult } | null {
  const valid = findValidMoves(arrows, tiles, gridSize);
  if (valid.length === 0) return null;

  let best = valid[0];
  let bestScore = -1;

  for (const candidate of valid) {
    const after = arrows.filter((a) => a.id !== candidate.id);
    const unlockedCount = findValidMoves(after, tiles, gridSize).length;
    const score = (candidate.variant === 'KEY' ? 100 : 0) + unlockedCount;
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  return {
    arrow: best,
    path: traceArrowPath(best, arrows, tiles, gridSize),
  };
}

export function calculateStars(moves: number, mistakes: number, optimalMoves: number): number {
  // 3 stars: zero blocked taps and optimal moves
  if (mistakes === 0 && moves <= optimalMoves) {
    return 3;
  }
  // 2 stars: minor mis-taps relative to board size
  const twoStarMaxMistakes = Math.max(2, Math.floor(optimalMoves * 0.25));
  if (mistakes <= twoStarMaxMistakes) {
    return 2;
  }
  return 1;
}

export function calculateScore(
  levelNumber: number,
  stars: number,
  mistakes: number,
  optimalMoves: number
): number {
  const base = Math.max(1, levelNumber) * 50 + optimalMoves * 25;
  const starBonus = stars * 120;
  const accuracyBonus = Math.max(0, 150 - mistakes * 35);
  return base + starBonus + accuracyBonus;
}

export function calculateCoinReward(
  stars: number,
  isFirstClear: boolean,
  difficulty: DifficultyTier,
  isDaily?: boolean
): number {
  if (isDaily) {
    return 50 + stars * 15;
  }
  const tierBonus: Record<DifficultyTier, number> = {
    BEGINNER: 5,
    EASY: 10,
    INTERMEDIATE: 15,
    ADVANCED: 20,
    EXPERT: 30,
  };
  const firstBonus = isFirstClear ? 10 : 0;
  return stars * 6 + tierBonus[difficulty] + firstBonus;
}

export function getDifficultyForLevel(levelNumber: number): DifficultyTier {
  if (levelNumber <= 20) return 'BEGINNER';
  if (levelNumber <= 40) return 'EASY';
  if (levelNumber <= 60) return 'INTERMEDIATE';
  if (levelNumber <= 80) return 'ADVANCED';
  return 'EXPERT';
}

export function getDifficultyLabel(tier: DifficultyTier): string {
  switch (tier) {
    case 'BEGINNER':
      return 'Beginner';
    case 'EASY':
      return 'Easy';
    case 'INTERMEDIATE':
      return 'Intermediate';
    case 'ADVANCED':
      return 'Advanced';
    case 'EXPERT':
      return 'Expert';
  }
}

export function isLevelComplete(arrows: ArrowPiece[]): boolean {
  return arrows.length === 0;
}
