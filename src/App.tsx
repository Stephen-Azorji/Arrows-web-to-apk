import { useCallback, useEffect, useState } from 'react';
import { AchievementsModal } from './components/AchievementsModal';
import { DailyChallengeModal } from './components/DailyChallengeModal';
import { GameView } from './components/GameView';
import { LevelSelect } from './components/LevelSelect';
import { MainMenu } from './components/MainMenu';
import { SettingsModal } from './components/SettingsModal';
import { TutorialModal } from './components/TutorialModal';
import {
  getDailyChallengeConfig,
  getLevelConfig,
  TOTAL_LEVELS,
} from './game/generator';
import { soundEngine } from './game/sound';
import {
  evaluateAchievements,
  getTodayDateString,
  getYesterdayDateString,
  loadProgress,
  resetAllProgress,
  saveProgress,
} from './game/storage';
import {
  AchievementDef,
  GameSettings,
  LevelConfig,
  PlayerProgress,
} from './game/types';

type ActiveScreen = 'MENU' | 'LEVELS' | 'PLAYING';

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const [screen, setScreen] = useState<ActiveScreen>('MENU');
  const [activeLevel, setActiveLevel] = useState<LevelConfig | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const [showTutorial, setShowTutorial] = useState(false);
  const [showDailyModal, setShowDailyModal] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Sync audio settings & persist progress whenever progress changes
  useEffect(() => {
    saveProgress(progress);
    soundEngine.syncSettings(
      progress.settings.soundEnabled,
      progress.settings.musicEnabled,
      progress.settings.vibrationEnabled
    );
  }, [progress]);

  // Clean up music timer on unmount
  useEffect(() => {
    return () => soundEngine.stopMusicLoop();
  }, []);

  const launchLevel = useCallback((config: LevelConfig) => {
    setIsTransitioning(true);
    window.setTimeout(() => {
      setActiveLevel(config);
      setScreen('PLAYING');
      setIsTransitioning(false);
    }, 90);
  }, []);

  const handlePlayCurrent = useCallback(() => {
    const cfg = getLevelConfig(progress.currentLevel);
    launchLevel(cfg);
  }, [progress.currentLevel, launchLevel]);

  const handleSelectLevel = useCallback(
    (levelNumber: number) => {
      const cfg = getLevelConfig(levelNumber);
      launchLevel(cfg);
    },
    [launchLevel]
  );

  const handlePlayDaily = useCallback(() => {
    setShowDailyModal(false);
    const today = getTodayDateString();
    const cfg = getDailyChallengeConfig(today);
    launchLevel(cfg);
  }, [launchLevel]);

  const handleToggleSound = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        soundEnabled: !prev.settings.soundEnabled,
      },
    }));
  }, []);

  const handleUpdateSettings = useCallback((nextSettings: GameSettings) => {
    setProgress((prev) => ({
      ...prev,
      settings: nextSettings,
    }));
  }, []);

  const handleSpendCoins = useCallback(
    (amount: number): boolean => {
      if (progress.coins < amount) return false;
      setProgress((prev) => ({
        ...prev,
        coins: Math.max(0, prev.coins - amount),
        hintsUsed: prev.hintsUsed + 1,
      }));
      return true;
    },
    [progress.coins]
  );

  const handleLevelComplete = useCallback(
    (result: {
      levelNumber: number;
      stars: number;
      moves: number;
      mistakes: number;
      score: number;
      coinsEarned: number;
      isDaily?: boolean;
      dailyDate?: string;
    }): AchievementDef[] => {
      let newlyUnlockedList: AchievementDef[] = [];

      setProgress((prev) => {
        let next: PlayerProgress = {
          ...prev,
          coins: prev.coins + result.coinsEarned,
          totalMovesMade: prev.totalMovesMade + result.moves,
        };

        if (result.isDaily && result.dailyDate) {
          const alreadyDone = prev.daily.completedDates.includes(result.dailyDate);
          const yesterday = getYesterdayDateString();
          const nextStreak = alreadyDone
            ? prev.daily.streak
            : prev.daily.lastCompletedDate === yesterday
              ? prev.daily.streak + 1
              : 1;

          next = {
            ...next,
            daily: {
              ...prev.daily,
              completedDates: alreadyDone
                ? prev.daily.completedDates
                : [...prev.daily.completedDates, result.dailyDate],
              streak: nextStreak,
              lastCompletedDate: result.dailyDate,
            },
          };
        } else if (result.levelNumber > 0) {
          const existing = prev.completedLevels[result.levelNumber];
          const updatedRecord = {
            stars: Math.max(existing?.stars ?? 0, result.stars),
            bestMoves:
              existing?.bestMoves !== undefined
                ? Math.min(existing.bestMoves, result.moves)
                : result.moves,
            bestScore: Math.max(existing?.bestScore ?? 0, result.score),
          };
          const unlockedNext = Math.min(
            TOTAL_LEVELS,
            Math.max(prev.currentLevel, result.levelNumber + 1)
          );

          next = {
            ...next,
            currentLevel: unlockedNext,
            completedLevels: {
              ...prev.completedLevels,
              [result.levelNumber]: updatedRecord,
            },
          };
        }

        const evalResult = evaluateAchievements(next);
        newlyUnlockedList = evalResult.newlyUnlocked;
        return evalResult.updated;
      });

      return newlyUnlockedList;
    },
    []
  );

  const handleNextLevel = useCallback(() => {
    if (!activeLevel || activeLevel.isDaily) {
      setScreen('MENU');
      return;
    }
    const nextNum = Math.min(TOTAL_LEVELS, activeLevel.levelNumber + 1);
    launchLevel(getLevelConfig(nextNum));
  }, [activeLevel, launchLevel]);

  const handleClaimDailyLoginBonus = useCallback(() => {
    const today = getTodayDateString();
    setProgress((prev) => {
      if (prev.daily.lastRewardClaimDate === today) return prev;
      return {
        ...prev,
        coins: prev.coins + 25,
        daily: {
          ...prev.daily,
          lastRewardClaimDate: today,
        },
      };
    });
  }, []);

  const handleCompleteTutorial = useCallback(() => {
    setProgress((prev) =>
      prev.tutorialCompleted ? prev : { ...prev, tutorialCompleted: true }
    );
  }, []);

  const handleResetProgress = useCallback(() => {
    const fresh = resetAllProgress();
    setProgress(fresh);
    setActiveLevel(null);
    setScreen('MENU');
  }, []);

  return (
    <div
      className={`min-h-[100dvh] bg-[#F6F8FB] transition-opacity duration-150 ${
        isTransitioning ? 'opacity-60' : 'opacity-100'
      }`}
    >
      {screen === 'MENU' && (
        <MainMenu
          progress={progress}
          onPlayCurrent={handlePlayCurrent}
          onOpenLevels={() => setScreen('LEVELS')}
          onOpenDaily={() => setShowDailyModal(true)}
          onOpenTutorial={() => setShowTutorial(true)}
          onOpenAchievements={() => setShowAchievements(true)}
          onOpenSettings={() => setShowSettings(true)}
          onToggleSound={handleToggleSound}
          onClaimDailyLoginBonus={handleClaimDailyLoginBonus}
        />
      )}

      {screen === 'LEVELS' && (
        <LevelSelect
          progress={progress}
          onSelectLevel={handleSelectLevel}
          onBack={() => setScreen('MENU')}
        />
      )}

      {screen === 'PLAYING' && activeLevel && (
        <GameView
          key={`${activeLevel.levelNumber}_${activeLevel.dailyDate ?? 'std'}`}
          level={activeLevel}
          coins={progress.coins}
          soundEnabled={progress.settings.soundEnabled}
          isAlreadyCompleted={
            activeLevel.isDaily
              ? progress.daily.completedDates.includes(activeLevel.dailyDate ?? '')
              : Boolean(progress.completedLevels[activeLevel.levelNumber])
          }
          onToggleSound={handleToggleSound}
          onSpendCoins={handleSpendCoins}
          onLevelComplete={handleLevelComplete}
          onNextLevel={handleNextLevel}
          onExitToMenu={() => setScreen('MENU')}
          onOpenTutorial={() => setShowTutorial(true)}
        />
      )}

      {/* Modals */}
      {showTutorial && (
        <TutorialModal
          onClose={() => setShowTutorial(false)}
          onCompleteTutorial={handleCompleteTutorial}
        />
      )}

      {showDailyModal && (
        <DailyChallengeModal
          daily={progress.daily}
          onPlayDaily={handlePlayDaily}
          onClose={() => setShowDailyModal(false)}
        />
      )}

      {showAchievements && (
        <AchievementsModal
          unlockedIds={progress.unlockedAchievements}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          settings={progress.settings}
          onUpdateSettings={handleUpdateSettings}
          onOpenTutorial={() => setShowTutorial(true)}
          onResetProgress={handleResetProgress}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
