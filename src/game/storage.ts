import { AchievementDef, PlayerProgress } from './types';

const STORAGE_KEY = 'arrows_puzzle_progress_v1';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_clear',
    title: 'First Escape',
    description: 'Complete your first puzzle level.',
    rewardCoins: 25,
    icon: 'compass',
  },
  {
    id: 'perfectionist_5',
    title: 'Precision Tactician',
    description: 'Earn 3 stars on 5 different levels.',
    rewardCoins: 40,
    icon: 'star',
  },
  {
    id: 'beginner_master',
    title: 'Beginner Graduate',
    description: 'Complete all 20 Beginner levels.',
    rewardCoins: 75,
    icon: 'award',
  },
  {
    id: 'easy_master',
    title: 'Corridor Navigator',
    description: 'Complete all 20 Easy levels.',
    rewardCoins: 100,
    icon: 'zap',
  },
  {
    id: 'intermediate_master',
    title: 'Prism Architect',
    description: 'Complete all 20 Intermediate levels.',
    rewardCoins: 150,
    icon: 'shield',
  },
  {
    id: 'daily_player',
    title: 'Daily Challenger',
    description: 'Complete a Daily Challenge puzzle.',
    rewardCoins: 50,
    icon: 'flame',
  },
  {
    id: 'stars_50',
    title: 'Star Collector',
    description: 'Earn 50 total stars across levels.',
    rewardCoins: 80,
    icon: 'star',
  },
  {
    id: 'stars_150',
    title: 'Grand Strategist',
    description: 'Earn 150 total stars across levels.',
    rewardCoins: 200,
    icon: 'award',
  },
];

export const DEFAULT_PROGRESS: PlayerProgress = {
  currentLevel: 1,
  completedLevels: {},
  coins: 100,
  settings: {
    soundEnabled: true,
    musicEnabled: false,
    vibrationEnabled: true,
  },
  daily: {
    completedDates: [],
    streak: 0,
    lastCompletedDate: null,
    lastRewardClaimDate: null,
  },
  unlockedAchievements: [],
  tutorialCompleted: false,
  totalMovesMade: 0,
  hintsUsed: 0,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_PROGRESS);
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...structuredClone(DEFAULT_PROGRESS),
      ...parsed,
      settings: {
        ...DEFAULT_PROGRESS.settings,
        ...(parsed.settings ?? {}),
      },
      daily: {
        ...DEFAULT_PROGRESS.daily,
        ...(parsed.daily ?? {}),
      },
      completedLevels: parsed.completedLevels ?? {},
      unlockedAchievements: parsed.unlockedAchievements ?? [],
    };
  } catch {
    return structuredClone(DEFAULT_PROGRESS);
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function resetAllProgress(): PlayerProgress {
  const fresh = structuredClone(DEFAULT_PROGRESS);
  saveProgress(fresh);
  return fresh;
}

export function getTotalStars(progress: PlayerProgress): number {
  return Object.values(progress.completedLevels).reduce((sum, rec) => sum + rec.stars, 0);
}

export function getTotalScore(progress: PlayerProgress): number {
  return Object.values(progress.completedLevels).reduce((sum, rec) => sum + rec.bestScore, 0);
}

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateString(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getCountdownToMidnight(): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
  const hours = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  const secs = Math.floor((diffMs % 60000) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function evaluateAchievements(progress: PlayerProgress): {
  updated: PlayerProgress;
  newlyUnlocked: AchievementDef[];
} {
  const completedIds = Object.keys(progress.completedLevels).map(Number);
  const totalStars = getTotalStars(progress);
  const threeStarCount = Object.values(progress.completedLevels).filter((r) => r.stars === 3).length;

  const hasRangeComplete = (start: number, end: number) => {
    for (let i = start; i <= end; i++) {
      if (!progress.completedLevels[i]) return false;
    }
    return true;
  };

  const conditions: Record<string, boolean> = {
    first_clear: completedIds.length >= 1,
    perfectionist_5: threeStarCount >= 5,
    beginner_master: hasRangeComplete(1, 20),
    easy_master: hasRangeComplete(21, 40),
    intermediate_master: hasRangeComplete(41, 60),
    daily_player: progress.daily.completedDates.length >= 1,
    stars_50: totalStars >= 50,
    stars_150: totalStars >= 150,
  };

  const newlyUnlocked: AchievementDef[] = [];
  let addedCoins = 0;
  const unlockedSet = new Set(progress.unlockedAchievements);

  for (const ach of ACHIEVEMENTS) {
    if (!unlockedSet.has(ach.id) && conditions[ach.id]) {
      unlockedSet.add(ach.id);
      newlyUnlocked.push(ach);
      addedCoins += ach.rewardCoins;
    }
  }

  if (newlyUnlocked.length === 0) {
    return { updated: progress, newlyUnlocked: [] };
  }

  return {
    updated: {
      ...progress,
      coins: progress.coins + addedCoins,
      unlockedAchievements: Array.from(unlockedSet),
    },
    newlyUnlocked,
  };
}
