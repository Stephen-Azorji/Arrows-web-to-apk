export type Direction = 'UP' | 'RIGHT' | 'DOWN' | 'LEFT';

export type ArrowVariant = 'BLUE' | 'ORANGE' | 'KEY';

export type TileType = 'EMPTY' | 'WALL' | 'DEFLECT_NE' | 'DEFLECT_NW' | 'LOCK';

export type DifficultyTier =
  | 'BEGINNER'
  | 'EASY'
  | 'INTERMEDIATE'
  | 'ADVANCED'
  | 'EXPERT';

export interface ArrowPiece {
  id: string;
  r: number;
  c: number;
  dir: Direction;
  variant: ArrowVariant;
}

export interface LevelConfig {
  levelNumber: number; // 1..100 (0 for tutorial, -1 for daily)
  title: string;
  difficulty: DifficultyTier;
  gridSize: number;
  tiles: TileType[][];
  arrows: ArrowPiece[];
  optimalMoves: number;
  isDaily?: boolean;
  dailyDate?: string;
}

export interface Waypoint {
  r: number;
  c: number;
  dir: Direction;
}

export interface PathResult {
  canExit: boolean;
  waypoints: Waypoint[];
  blockedAt?: {
    r: number;
    c: number;
    reason: 'ARROW' | 'WALL' | 'LOCK' | 'LOOP';
    blockerArrowId?: string;
  };
}

export interface MoveSnapshot {
  arrows: ArrowPiece[];
  moves: number;
  mistakes: number;
}

export interface LevelRecord {
  stars: number; // 1..3
  bestMoves: number;
  bestScore: number;
}

export interface GameSettings {
  soundEnabled: boolean;
  musicEnabled: boolean;
  vibrationEnabled: boolean;
}

export interface DailyProgress {
  completedDates: string[];
  streak: number;
  lastCompletedDate: string | null;
  lastRewardClaimDate: string | null;
}

export interface PlayerProgress {
  currentLevel: number; // highest unlocked level (1..100)
  completedLevels: Record<number, LevelRecord>;
  coins: number;
  settings: GameSettings;
  daily: DailyProgress;
  unlockedAchievements: string[];
  tutorialCompleted: boolean;
  totalMovesMade: number;
  hintsUsed: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  icon: 'star' | 'zap' | 'shield' | 'award' | 'flame' | 'compass';
}
