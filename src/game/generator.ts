import { getDifficultyForLevel, solveBoard, traceArrowPath } from './engine';
import {
  ArrowPiece,
  ArrowVariant,
  DifficultyTier,
  Direction,
  LevelConfig,
  TileType,
} from './types';

const ALL_DIRS: Direction[] = ['UP', 'RIGHT', 'DOWN', 'LEFT'];

// Deterministic Mulberry32 PRNG
function createRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createEmptyGrid(size: number): TileType[][] {
  return Array.from({ length: size }, () => Array.from({ length: size }, () => 'EMPTY'));
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface GenParams {
  gridSize: number;
  targetArrows: number;
  wallCount: number;
  deflectorCount: number;
  keyCount: number;
  lockCount: number;
  maxInitialFree: number;
}

function getLevelParams(levelNumber: number): GenParams {
  if (levelNumber <= 10) {
    return {
      gridSize: 4,
      targetArrows: Math.min(9, 4 + Math.floor(levelNumber * 0.6)),
      wallCount: levelNumber >= 6 ? 1 : 0,
      deflectorCount: 0,
      keyCount: 0,
      lockCount: 0,
      maxInitialFree: 3,
    };
  }
  if (levelNumber <= 20) {
    return {
      gridSize: 5,
      targetArrows: 10 + Math.floor((levelNumber - 10) * 0.5),
      wallCount: 2 + Math.floor((levelNumber - 11) / 4),
      deflectorCount: 0,
      keyCount: 0,
      lockCount: 0,
      maxInitialFree: 4,
    };
  }
  if (levelNumber <= 30) {
    return {
      gridSize: 5,
      targetArrows: 14 + Math.floor((levelNumber - 20) * 0.4),
      wallCount: 3 + Math.floor((levelNumber - 21) / 4),
      deflectorCount: 0,
      keyCount: 0,
      lockCount: 0,
      maxInitialFree: 4,
    };
  }
  if (levelNumber <= 40) {
    return {
      gridSize: 6,
      targetArrows: 17 + Math.floor((levelNumber - 30) * 0.4),
      wallCount: 4 + Math.floor((levelNumber - 31) / 4),
      deflectorCount: 0,
      keyCount: 0,
      lockCount: 0,
      maxInitialFree: 5,
    };
  }
  if (levelNumber <= 60) {
    return {
      gridSize: 6,
      targetArrows: 19 + Math.floor((levelNumber - 40) * 0.3),
      wallCount: 4 + Math.floor((levelNumber - 41) / 7),
      deflectorCount: 1 + Math.floor((levelNumber - 41) / 7),
      keyCount: 0,
      lockCount: 0,
      maxInitialFree: 5,
    };
  }
  if (levelNumber <= 70) {
    return {
      gridSize: 6,
      targetArrows: 21 + Math.floor((levelNumber - 60) * 0.35),
      wallCount: 5,
      deflectorCount: 2,
      keyCount: 1,
      lockCount: 1 + (levelNumber >= 66 ? 1 : 0),
      maxInitialFree: 5,
    };
  }
  if (levelNumber <= 80) {
    return {
      gridSize: 7,
      targetArrows: 25 + Math.floor((levelNumber - 70) * 0.4),
      wallCount: 6,
      deflectorCount: 3,
      keyCount: 1,
      lockCount: 2,
      maxInitialFree: 6,
    };
  }
  // 81..100: EXPERT
  return {
    gridSize: 7,
    targetArrows: 28 + Math.floor((levelNumber - 80) * 0.35),
    wallCount: 6 + Math.floor((levelNumber - 81) / 6),
    deflectorCount: 3 + (levelNumber >= 90 ? 1 : 0),
    keyCount: levelNumber >= 92 ? 2 : 1,
    lockCount: levelNumber >= 90 ? 3 : 2,
    maxInitialFree: 6,
  };
}

interface PlacedInfo {
  arrow: ArrowPiece;
  pathCells: Set<string>;
}

function buildVerifiedLevel(
  levelNumber: number,
  difficulty: DifficultyTier,
  title: string,
  params: GenParams,
  baseSeed: number,
  extra?: { isDaily?: boolean; dailyDate?: string }
): LevelConfig {
  const { gridSize, targetArrows, wallCount, deflectorCount, keyCount, lockCount, maxInitialFree } =
    params;

  let bestFallback: LevelConfig | null = null;

  for (let attempt = 0; attempt < 45; attempt++) {
    const rng = createRng(baseSeed + attempt * 7919);
    const tiles = createEmptyGrid(gridSize);

    // Candidate coordinates
    const interiorCoords: Array<[number, number]> = [];
    const allCoords: Array<[number, number]> = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        allCoords.push([r, c]);
        if (r > 0 && r < gridSize - 1 && c > 0 && c < gridSize - 1) {
          interiorCoords.push([r, c]);
        }
      }
    }

    shuffleInPlace(interiorCoords, rng);
    shuffleInPlace(allCoords, rng);

    // 1. Place deflectors strictly inside interior so reflections stay interesting
    let placedDeflectors = 0;
    for (const [r, c] of interiorCoords) {
      if (placedDeflectors >= deflectorCount) break;
      tiles[r][c] = rng() < 0.5 ? 'DEFLECT_NE' : 'DEFLECT_NW';
      placedDeflectors++;
    }

    // 2. Place walls (prefer interior, avoid boxing cells completely)
    let placedWalls = 0;
    const wallPool = [...interiorCoords, ...allCoords];
    for (const [r, c] of wallPool) {
      if (placedWalls >= wallCount) break;
      if (tiles[r][c] !== 'EMPTY') continue;
      // Avoid placing walls adjacent to too many walls/deflectors
      let adjBlocked = 0;
      for (const [dr, dc] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && tiles[nr][nc] !== 'EMPTY') {
          adjBlocked++;
        }
      }
      if (adjBlocked >= 2) continue;
      tiles[r][c] = 'WALL';
      placedWalls++;
    }

    // 3. Place LOCK tiles (prefer interior or near-edge corridors)
    let placedLocks = 0;
    for (const [r, c] of interiorCoords) {
      if (placedLocks >= lockCount) break;
      if (tiles[r][c] !== 'EMPTY') continue;
      tiles[r][c] = 'LOCK';
      placedLocks++;
    }

    // 4. Reverse-construct arrows in reverse solution order!
    const placed: PlacedInfo[] = [];
    const occupied = new Set<string>();
    const hasLocks = placedLocks > 0 && keyCount > 0;
    const postKeyTarget = hasLocks ? Math.max(2, Math.floor(targetArrows * 0.35)) : targetArrows;

    const placeOneArrow = (
      variant: ArrowVariant,
      locksCurrentlyActive: boolean,
      preferPassingThroughLock: boolean
    ): boolean => {
      const currentArrows = placed.map((p) => p.arrow);
      let bestScore = -Infinity;
      let bestCandidates: Array<{ r: number; c: number; dir: Direction; pathCells: Set<string> }> =
        [];

      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          if (tiles[r][c] !== 'EMPTY') continue;
          if (occupied.has(`${r},${c}`)) continue;

          for (const dir of ALL_DIRS) {
            const candidate: ArrowPiece = {
              id: `temp`,
              r,
              c,
              dir,
              variant,
            };
            const res = traceArrowPath(
              candidate,
              currentArrows,
              tiles,
              gridSize,
              locksCurrentlyActive
            );
            if (!res.canExit) continue;

            // Compute quality score
            let score = 0;

            // Huge bonus if this cell blocks an already-placed arrow (creates dependency chain!)
            let blocksCount = 0;
            for (const p of placed) {
              if (p.pathCells.has(`${r},${c}`)) {
                blocksCount++;
              }
            }
            score += blocksCount * 32;

            // Bonus for longer exit paths and deflector usage
            score += res.waypoints.length * 3;
            let usesDeflector = false;
            let passesLock = false;
            const pathCells = new Set<string>();
            for (const wp of res.waypoints) {
              if (wp.r >= 0 && wp.r < gridSize && wp.c >= 0 && wp.c < gridSize) {
                pathCells.add(`${wp.r},${wp.c}`);
                const t = tiles[wp.r][wp.c];
                if (t === 'DEFLECT_NE' || t === 'DEFLECT_NW') usesDeflector = true;
                if (t === 'LOCK') passesLock = true;
              }
            }
            if (usesDeflector) score += 22;
            if (preferPassingThroughLock && passesLock) score += 45;

            // Slight penalty if on outer rim pointing directly out (1-step trivial exit)
            if (res.waypoints.length <= 2) {
              score -= 10;
            }

            // Small deterministic jitter for variety
            score += rng() * 6;

            if (score > bestScore) {
              bestScore = score;
              bestCandidates = [{ r, c, dir, pathCells }];
            } else if (score > bestScore - 2) {
              bestCandidates.push({ r, c, dir, pathCells });
            }
          }
        }
      }

      if (bestCandidates.length === 0) return false;
      const pick = bestCandidates[Math.floor(rng() * bestCandidates.length)];
      const arrowVariant: ArrowVariant =
        variant === 'KEY'
          ? 'KEY'
          : (pick.dir === 'UP' || pick.dir === 'RIGHT') !== (rng() < 0.25)
            ? 'BLUE'
            : 'ORANGE';

      const newArrow: ArrowPiece = {
        id: `a_${placed.length + 1}`,
        r: pick.r,
        c: pick.c,
        dir: pick.dir,
        variant: arrowVariant,
      };
      placed.push({ arrow: newArrow, pathCells: pick.pathCells });
      occupied.add(`${pick.r},${pick.c}`);
      return true;
    };

    // Phase A: Post-Key arrows (placed first -> solved LAST when locks are OPEN)
    for (let i = 0; i < postKeyTarget; i++) {
      if (!placeOneArrow('BLUE', false, hasLocks && i < 2)) break;
    }

    // Phase B: Key arrow(s) (placed next -> solved in middle while locks are STILL CLOSED)
    if (hasLocks) {
      for (let k = 0; k < keyCount; k++) {
        placeOneArrow('KEY', true, false);
      }
    }

    // Phase C: Pre-Key arrows (placed last -> solved FIRST while locks are CLOSED)
    while (placed.length < targetArrows) {
      if (!placeOneArrow('ORANGE', hasLocks, false)) break;
    }

    const arrows = placed.map((p, idx) => ({
      ...p.arrow,
      id: `a_${idx + 1}`,
    }));

    const verification = solveBoard(arrows, tiles, gridSize);
    if (!verification.solvable || arrows.length === 0) {
      continue;
    }

    const config: LevelConfig = {
      levelNumber,
      title,
      difficulty,
      gridSize,
      tiles,
      arrows,
      optimalMoves: arrows.length,
      ...extra,
    };

    if (!bestFallback || arrows.length > bestFallback.arrows.length) {
      bestFallback = config;
    }

    // Accept if meets quality target
    if (
      arrows.length >= Math.max(4, targetArrows - 2) &&
      verification.initialFreeCount >= 1 &&
      verification.initialFreeCount <= maxInitialFree
    ) {
      return config;
    }
  }

  if (bestFallback) {
    return bestFallback;
  }

  // Guaranteed safe fallback (impossible to hit in practice)
  return createHandcraftedLevel1();
}

function createHandcraftedLevel1(): LevelConfig {
  const tiles = createEmptyGrid(4);
  const arrows: ArrowPiece[] = [
    { id: 'a_1', r: 0, c: 1, dir: 'UP', variant: 'BLUE' },
    { id: 'a_2', r: 1, c: 1, dir: 'UP', variant: 'ORANGE' },
    { id: 'a_3', r: 1, c: 2, dir: 'LEFT', variant: 'BLUE' },
    { id: 'a_4', r: 2, c: 2, dir: 'UP', variant: 'ORANGE' },
    { id: 'a_5', r: 2, c: 0, dir: 'RIGHT', variant: 'BLUE' },
  ];
  return {
    levelNumber: 1,
    title: 'First Escape',
    difficulty: 'BEGINNER',
    gridSize: 4,
    tiles,
    arrows,
    optimalMoves: arrows.length,
  };
}

function createHandcraftedLevel2(): LevelConfig {
  const tiles = createEmptyGrid(4);
  tiles[1][2] = 'WALL';
  const arrows: ArrowPiece[] = [
    { id: 'a_1', r: 0, c: 2, dir: 'UP', variant: 'ORANGE' },
    { id: 'a_2', r: 0, c: 0, dir: 'RIGHT', variant: 'BLUE' },
    { id: 'a_3', r: 1, c: 0, dir: 'UP', variant: 'ORANGE' },
    { id: 'a_4', r: 3, c: 0, dir: 'UP', variant: 'BLUE' },
    { id: 'a_5', r: 3, c: 2, dir: 'LEFT', variant: 'ORANGE' },
    { id: 'a_6', r: 2, c: 2, dir: 'DOWN', variant: 'BLUE' },
    { id: 'a_7', r: 2, c: 1, dir: 'RIGHT', variant: 'ORANGE' },
  ];
  return {
    levelNumber: 2,
    title: 'Mind the Block',
    difficulty: 'BEGINNER',
    gridSize: 4,
    tiles,
    arrows,
    optimalMoves: arrows.length,
  };
}

function createHandcraftedLevel3(): LevelConfig {
  const tiles = createEmptyGrid(4);
  tiles[1][1] = 'WALL';
  tiles[2][2] = 'WALL';
  const arrows: ArrowPiece[] = [
    { id: 'a_1', r: 0, c: 1, dir: 'UP', variant: 'BLUE' },
    { id: 'a_2', r: 1, c: 2, dir: 'UP', variant: 'ORANGE' },
    { id: 'a_3', r: 3, c: 1, dir: 'DOWN', variant: 'BLUE' },
    { id: 'a_4', r: 3, c: 3, dir: 'LEFT', variant: 'ORANGE' },
    { id: 'a_5', r: 0, c: 3, dir: 'DOWN', variant: 'BLUE' },
    { id: 'a_6', r: 0, c: 0, dir: 'RIGHT', variant: 'ORANGE' },
    { id: 'a_7', r: 2, c: 0, dir: 'UP', variant: 'BLUE' },
    { id: 'a_8', r: 2, c: 1, dir: 'LEFT', variant: 'ORANGE' },
  ];
  return {
    levelNumber: 3,
    title: 'Twin Pillars',
    difficulty: 'BEGINNER',
    gridSize: 4,
    tiles,
    arrows,
    optimalMoves: arrows.length,
  };
}

const LEVEL_CACHE = new Map<number, LevelConfig>();

const CHAPTER_TITLES: Record<DifficultyTier, string[]> = {
  BEGINNER: [
    'First Escape',
    'Mind the Block',
    'Twin Pillars',
    'Clear Horizon',
    'Open Lane',
    'Corner Pocket',
    'Stepping Stones',
    'Crossroads',
    'Side Step',
    'Gatekeeper',
    'Maze Entry',
    'Split Path',
    'Inner Loop',
    'Quiet Corridor',
    'Shifting Lanes',
    'Double Take',
    'Open Sky',
    'Narrow Pass',
    'Cascade',
    'Beginner Finale',
  ],
  EASY: [
    'Brickyard',
    'Gridlock',
    'Traffic Jam',
    'Parallel Lines',
    'Detour',
    'Boxed In',
    'Checkmate',
    'Slipstream',
    'Four Corners',
    'Alleyway',
    'Overpass',
    'Pinwheel',
    'Domino Row',
    'Switchback',
    'Courtyard',
    'Crosswind',
    'Thread the Needle',
    'Turnstile',
    'Backtrack',
    'Easy Summit',
  ],
  INTERMEDIATE: [
    'First Bounce',
    'Mirror Hall',
    'Ricochet',
    'Angled Escape',
    'Prism Path',
    'Double Bend',
    'Labyrinthine',
    'Deflector Grid',
    'Periscope',
    'Zigzag',
    'Clockwork',
    'Optical Turn',
    'Maze Runner',
    'Glass Corridor',
    'Shatterline',
    'Twisted Fate',
    'Cornerstone',
    'Vector Shift',
    'Reflective Mind',
    'Midpoint Mastery',
  ],
  ADVANCED: [
    'The Keyholder',
    'Locked Vault',
    'Seal Breaker',
    'Iron Gate',
    'Key & Mirror',
    'Chamber Lock',
    'Chain Reaction',
    'Deep Current',
    'Sanctuary',
    'Vault Cascade',
    'Grand Corridor',
    'Sentinel',
    'Precision Lock',
    'Citadel',
    'Master Key',
    'Fortress',
    'Clockwork Vault',
    'Inner Sanctum',
    'Keystone',
    'Advanced Peak',
  ],
  EXPERT: [
    'Twin Keys',
    'Obsidian Maze',
    'Apex Vector',
    'Labyrinth Core',
    'Grandmaster Grid',
    'Quantum Path',
    'Royal Vault',
    'Vortex',
    'Iron Labyrinth',
    'Nexus',
    'Double Seal',
    'Tactician',
    'Paradox',
    'Architect',
    'Sovereign',
    'Cathedral',
    'Eclipse',
    'Zenith',
    'Odyssey',
    'Final Ascent',
  ],
};

export const TOTAL_LEVELS = 100;

export function getLevelConfig(levelNumber: number): LevelConfig {
  const clamped = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  const cached = LEVEL_CACHE.get(clamped);
  if (cached) return cached;

  let config: LevelConfig;
  if (clamped === 1) {
    config = createHandcraftedLevel1();
  } else if (clamped === 2) {
    config = createHandcraftedLevel2();
  } else if (clamped === 3) {
    config = createHandcraftedLevel3();
  } else {
    const difficulty = getDifficultyForLevel(clamped);
    const tierOffset = (clamped - 1) % 20;
    const title = CHAPTER_TITLES[difficulty][tierOffset] ?? `Level ${clamped}`;
    const params = getLevelParams(clamped);
    const seed = clamped * 2654435761 + 104729;
    config = buildVerifiedLevel(clamped, difficulty, title, params, seed);
  }

  LEVEL_CACHE.set(clamped, config);
  return config;
}

export function getDailyChallengeConfig(dateStr: string): LevelConfig {
  const seed = hashString(`ARROWS_DAILY_${dateStr}`);
  const params: GenParams = {
    gridSize: 6,
    targetArrows: 22,
    wallCount: 5,
    deflectorCount: 2,
    keyCount: 1,
    lockCount: 2,
    maxInitialFree: 4,
  };
  return buildVerifiedLevel(-1, 'ADVANCED', `Daily · ${dateStr}`, params, seed, {
    isDaily: true,
    dailyDate: dateStr,
  });
}

export function getTutorialLevels(): Array<{
  step: number;
  title: string;
  instruction: string;
  config: LevelConfig;
}> {
  const step1Tiles = createEmptyGrid(3);
  const step1: LevelConfig = {
    levelNumber: 0,
    title: 'Tap to Exit',
    difficulty: 'BEGINNER',
    gridSize: 3,
    tiles: step1Tiles,
    arrows: [
      { id: 't1_1', r: 1, c: 1, dir: 'RIGHT', variant: 'BLUE' },
      { id: 't1_2', r: 0, c: 1, dir: 'UP', variant: 'ORANGE' },
    ],
    optimalMoves: 2,
  };

  const step2Tiles = createEmptyGrid(3);
  const step2: LevelConfig = {
    levelNumber: 0,
    title: 'Clear the Blocker',
    difficulty: 'BEGINNER',
    gridSize: 3,
    tiles: step2Tiles,
    arrows: [
      { id: 't2_1', r: 1, c: 2, dir: 'UP', variant: 'ORANGE' },
      { id: 't2_2', r: 1, c: 0, dir: 'RIGHT', variant: 'BLUE' },
      { id: 't2_3', r: 2, c: 0, dir: 'UP', variant: 'ORANGE' },
    ],
    optimalMoves: 3,
  };

  const step3Tiles = createEmptyGrid(4);
  step3Tiles[1][1] = 'WALL';
  step3Tiles[1][2] = 'DEFLECT_NW';
  const step3: LevelConfig = {
    levelNumber: 0,
    title: 'Walls & Deflectors',
    difficulty: 'INTERMEDIATE',
    gridSize: 4,
    tiles: step3Tiles,
    arrows: [
      { id: 't3_1', r: 1, c: 0, dir: 'DOWN', variant: 'BLUE' },
      { id: 't3_2', r: 0, c: 2, dir: 'DOWN', variant: 'ORANGE' },
      { id: 't3_3', r: 2, c: 2, dir: 'LEFT', variant: 'BLUE' },
    ],
    optimalMoves: 3,
  };

  return [
    {
      step: 1,
      title: '1. Tap Any Clear Arrow',
      instruction:
        'Each arrow slides in the direction it points. Tap both arrows to guide them off the board.',
      config: step1,
    },
    {
      step: 2,
      title: '2. Unblock in Order',
      instruction:
        'Arrows block other arrows in their path. Clear the outer orange arrow first to open the lane.',
      config: step2,
    },
    {
      step: 3,
      title: '3. Walls & 90° Deflectors',
      instruction:
        'Navy blocks stop paths permanently, while diagonal bumpers bend an arrow 90° around corners!',
      config: step3,
    },
  ];
}
