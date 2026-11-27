import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Star,
  Undo2,
  Volume2,
  VolumeX,
  ArrowRight,
  Home,
  HelpCircle,
  Trophy,
} from 'lucide-react';
import {
  areLocksActive,
  calculateCoinReward,
  calculateScore,
  calculateStars,
  findValidMoves,
  getBestHintArrow,
  getDifficultyLabel,
  isLevelComplete,
  traceArrowPath,
} from '../game/engine';
import { soundEngine } from '../game/sound';
import {
  AchievementDef,
  ArrowPiece,
  LevelConfig,
  MoveSnapshot,
  PathResult,
} from '../game/types';
import { TOTAL_LEVELS } from '../game/generator';
import { ExitingArrowInfo, PuzzleBoard } from './PuzzleBoard';

interface GameViewProps {
  level: LevelConfig;
  coins: number;
  soundEnabled: boolean;
  isAlreadyCompleted: boolean;
  onToggleSound: () => void;
  onSpendCoins: (amount: number) => boolean;
  onLevelComplete: (result: {
    levelNumber: number;
    stars: number;
    moves: number;
    mistakes: number;
    score: number;
    coinsEarned: number;
    isDaily?: boolean;
    dailyDate?: string;
  }) => AchievementDef[];
  onNextLevel: () => void;
  onExitToMenu: () => void;
  onOpenTutorial: () => void;
}

const HINT_COST = 20;

export const GameView: React.FC<GameViewProps> = ({
  level,
  coins,
  soundEnabled,
  isAlreadyCompleted,
  onToggleSound,
  onSpendCoins,
  onLevelComplete,
  onNextLevel,
  onExitToMenu,
  onOpenTutorial,
}) => {
  const [arrows, setArrows] = useState<ArrowPiece[]>(() => level.arrows);
  const [history, setHistory] = useState<MoveSnapshot[]>([]);
  const [moves, setMoves] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [combo, setCombo] = useState(0);
  const [exitingArrows, setExitingArrows] = useState<ExitingArrowInfo[]>([]);
  const [blockedFeedback, setBlockedFeedback] = useState<{
    arrowId: string;
    dir: ArrowPiece['dir'];
    blockedR: number;
    blockedC: number;
    waypoints: PathResult['waypoints'];
    timestamp: number;
  } | null>(null);
  const [activeHint, setActiveHint] = useState<{
    arrowId: string;
    path: PathResult;
  } | null>(null);
  const [freeHintUsed, setFreeHintUsed] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [victoryData, setVictoryData] = useState<{
    stars: number;
    score: number;
    coinsEarned: number;
    newAchievements: AchievementDef[];
  } | null>(null);

  const timersRef = useRef<number[]>([]);
  const lockTapRef = useRef(false);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  // Reset board cleanly whenever level changes
  useEffect(() => {
    clearAllTimers();
    setArrows(level.arrows);
    setHistory([]);
    setMoves(0);
    setMistakes(0);
    setCombo(0);
    setExitingArrows([]);
    setBlockedFeedback(null);
    setActiveHint(null);
    setFreeHintUsed(false);
    setIsPaused(false);
    setVictoryData(null);
    lockTapRef.current = false;
    return () => clearAllTimers();
  }, [level, clearAllTimers]);

  const hasDeflectors = useMemo(
    () =>
      level.tiles.some((row) =>
        row.some((t) => t === 'DEFLECT_NE' || t === 'DEFLECT_NW')
      ),
    [level.tiles]
  );

  const hasLocks = useMemo(
    () => level.tiles.some((row) => row.some((t) => t === 'LOCK')),
    [level.tiles]
  );

  const locksStillActive = useMemo(() => areLocksActive(arrows), [arrows]);

  const validMoveCount = useMemo(
    () => findValidMoves(arrows, level.tiles, level.gridSize).length,
    [arrows, level.tiles, level.gridSize]
  );

  const isStuck = arrows.length > 0 && validMoveCount === 0 && !victoryData;

  const projectedStars = useMemo(
    () => calculateStars(Math.max(moves, level.optimalMoves), mistakes, level.optimalMoves),
    [moves, mistakes, level.optimalMoves]
  );

  const handleRestart = useCallback(() => {
    soundEngine.playClick();
    clearAllTimers();
    setArrows(level.arrows);
    setHistory([]);
    setMoves(0);
    setMistakes(0);
    setCombo(0);
    setExitingArrows([]);
    setBlockedFeedback(null);
    setActiveHint(null);
    setIsPaused(false);
    setVictoryData(null);
    lockTapRef.current = false;
  }, [level.arrows, clearAllTimers]);

  const handleUndo = useCallback(() => {
    if (history.length === 0 || isPaused || victoryData) return;
    soundEngine.playClick();
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setArrows(prev.arrows);
    setMoves(prev.moves);
    setMistakes(prev.mistakes);
    setCombo(0);
    setBlockedFeedback(null);
    setActiveHint(null);
  }, [history, isPaused, victoryData]);

  const handleHint = useCallback(() => {
    if (isPaused || victoryData || arrows.length === 0) return;

    // If hint is already pointing to a valid arrow, just replay chime
    if (activeHint && arrows.some((a) => a.id === activeHint.arrowId)) {
      soundEngine.playHint();
      return;
    }

    const canAfford = coins >= HINT_COST;
    const canUseFree = !canAfford && !freeHintUsed;

    if (!canAfford && !canUseFree) {
      soundEngine.playBlocked();
      return;
    }

    const best = getBestHintArrow(arrows, level.tiles, level.gridSize);
    if (!best) {
      soundEngine.playBlocked();
      return;
    }

    if (canAfford) {
      onSpendCoins(HINT_COST);
    } else {
      setFreeHintUsed(true);
    }

    soundEngine.playHint();
    setActiveHint({ arrowId: best.arrow.id, path: best.path });
  }, [
    isPaused,
    victoryData,
    arrows,
    activeHint,
    coins,
    freeHintUsed,
    level.tiles,
    level.gridSize,
    onSpendCoins,
  ]);

  const handleArrowTap = useCallback(
    (tapped: ArrowPiece) => {
      if (isPaused || victoryData || lockTapRef.current) return;
      soundEngine.unlockAudio();

      // Verify arrow still exists in current state (anti double-tap)
      const currentArrow = arrows.find((a) => a.id === tapped.id);
      if (!currentArrow) return;

      const pathResult = traceArrowPath(
        currentArrow,
        arrows,
        level.tiles,
        level.gridSize
      );

      if (pathResult.canExit) {
        const snapshot: MoveSnapshot = {
          arrows,
          moves,
          mistakes,
        };
        const nextArrows = arrows.filter((a) => a.id !== currentArrow.id);
        const nextMoves = moves + 1;
        const wasLocked = areLocksActive(arrows);
        const nowLocked = areLocksActive(nextArrows);

        setHistory((h) => [...h, snapshot]);
        setArrows(nextArrows);
        setMoves(nextMoves);
        setCombo((c) => c + 1);
        setBlockedFeedback(null);
        if (activeHint?.arrowId === currentArrow.id) {
          setActiveHint(null);
        }

        // Play audio feedback
        if (wasLocked && !nowLocked && hasLocks) {
          soundEngine.playUnlock();
        } else {
          soundEngine.playArrowExit(combo);
        }

        // Spawn compositor exit ghost animation
        const exitInfo: ExitingArrowInfo = {
          arrow: currentArrow,
          waypoints: pathResult.waypoints,
        };
        setExitingArrows((prev) => [...prev, exitInfo]);

        const animDuration = Math.min(340, 160 + pathResult.waypoints.length * 28);
        const cleanupTimer = window.setTimeout(() => {
          setExitingArrows((prev) =>
            prev.filter((item) => item.arrow.id !== currentArrow.id)
          );
        }, animDuration);
        timersRef.current.push(cleanupTimer);

        // Check level completion
        if (isLevelComplete(nextArrows)) {
          lockTapRef.current = true;
          const stars = calculateStars(nextMoves, mistakes, level.optimalMoves);
          const score = calculateScore(
            level.levelNumber > 0 ? level.levelNumber : 35,
            stars,
            mistakes,
            level.optimalMoves
          );
          const coinsEarned = calculateCoinReward(
            stars,
            !isAlreadyCompleted,
            level.difficulty,
            level.isDaily
          );

          const winTimer = window.setTimeout(() => {
            soundEngine.playWin();
            const newAchievements = onLevelComplete({
              levelNumber: level.levelNumber,
              stars,
              moves: nextMoves,
              mistakes,
              score,
              coinsEarned,
              isDaily: level.isDaily,
              dailyDate: level.dailyDate,
            });
            setVictoryData({
              stars,
              score,
              coinsEarned,
              newAchievements,
            });
            for (let i = 0; i < stars; i++) {
              const st = window.setTimeout(() => soundEngine.playStar(i), 150 + i * 160);
              timersRef.current.push(st);
            }
          }, Math.min(300, animDuration));
          timersRef.current.push(winTimer);
        }
      } else {
        // Blocked! Do not move arrow, record bump & give crisp feedback
        soundEngine.playBlocked();
        setMoves((m) => m + 1);
        setMistakes((k) => k + 1);
        setCombo(0);

        const blockedAt = pathResult.blockedAt ?? {
          r: currentArrow.r,
          c: currentArrow.c,
        };
        const ts = Date.now();
        setBlockedFeedback({
          arrowId: currentArrow.id,
          dir: currentArrow.dir,
          blockedR: blockedAt.r,
          blockedC: blockedAt.c,
          waypoints: pathResult.waypoints,
          timestamp: ts,
        });

        const clearBump = window.setTimeout(() => {
          setBlockedFeedback((curr) => (curr?.timestamp === ts ? null : curr));
        }, 380);
        timersRef.current.push(clearBump);
      }
    },
    [
      isPaused,
      victoryData,
      arrows,
      level.tiles,
      level.gridSize,
      level.optimalMoves,
      level.levelNumber,
      level.difficulty,
      level.isDaily,
      level.dailyDate,
      moves,
      mistakes,
      combo,
      activeHint,
      hasLocks,
      isAlreadyCompleted,
      onLevelComplete,
    ]
  );

  // Keyboard shortcuts for desktop comfort
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!victoryData) {
          setIsPaused((p) => !p);
        }
      } else if ((e.key === 'r' || e.key === 'R') && !isPaused && !victoryData) {
        handleRestart();
      } else if ((e.key === 'z' || e.key === 'Z') && !isPaused && !victoryData) {
        handleUndo();
      } else if ((e.key === 'h' || e.key === 'H') && !isPaused && !victoryData) {
        handleHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [victoryData, isPaused, handleRestart, handleUndo, handleHint]);

  const hintButtonLabel =
    coins >= HINT_COST
      ? `${HINT_COST}`
      : !freeHintUsed
        ? 'Free'
        : `${HINT_COST}`;

  return (
    <div className="min-h-[100dvh] flex flex-col justify-between bg-[#F6F8FB] text-[#0F172A] px-4 py-3 sm:py-5 max-w-2xl mx-auto w-full">
      {/* Top HUD */}
      <header className="flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setIsPaused(true);
          }}
          aria-label="Pause game"
          className="h-11 w-11 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
        >
          <Pause className="w-5 h-5" />
        </button>

        <div className="text-center min-w-0 px-2">
          <div className="text-xs font-semibold text-slate-500 truncate">
            {level.isDaily
              ? 'Daily Challenge'
              : `Level ${level.levelNumber} · ${getDifficultyLabel(level.difficulty)}`}
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] truncate leading-tight">
            {level.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 h-11 px-3 rounded-xl bg-white border border-slate-200/90 shadow-xs">
            <Coins className="w-4 h-4 text-amber-500 shrink-0" />
            <span className="font-mono-num text-sm font-bold text-[#0F172A]">
              {coins}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onToggleSound();
            }}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="h-11 w-11 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5 text-slate-400" />}
          </button>
        </div>
      </header>

      {/* Main Playfield Zone */}
      <main className="flex-1 flex flex-col items-center justify-center py-2 sm:py-4 gap-3 min-h-0">
        {/* Clean Unboxed Telemetry Strip */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 text-xs sm:text-sm text-slate-600 font-medium">
          <span>
            Moves{' '}
            <strong className="font-mono-num text-[#0F172A]">
              {moves}
            </strong>
            <span className="text-slate-400 font-mono-num"> / {level.optimalMoves}</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span>
            Left{' '}
            <strong className="font-mono-num text-[#0F172A]">
              {arrows.length}
            </strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-0.5" aria-label={`Projected ${projectedStars} stars`}>
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`w-4 h-4 transition-colors ${
                  idx <= projectedStars
                    ? 'fill-amber-400 text-amber-500'
                    : 'fill-slate-200 text-slate-300'
                }`}
              />
            ))}
          </span>
        </div>

        {/* Mechanic Cue (only when special tiles exist on board) */}
        {(hasDeflectors || hasLocks) && (
          <p className="text-xs text-slate-500 text-center max-w-md px-2">
            {hasLocks && locksStillActive
              ? 'Guide the green Key Arrow off the board to unlock gold gates.'
              : hasDeflectors
                ? 'Blue angled bumpers deflect arrows 90° around corners.'
                : 'Gold gates are open — clear the remaining arrows!'}
          </p>
        )}

        {/* Central Puzzle Board */}
        <PuzzleBoard
          gridSize={level.gridSize}
          tiles={level.tiles}
          arrows={arrows}
          exitingArrows={exitingArrows}
          blockedFeedback={blockedFeedback}
          hintArrowId={activeHint?.arrowId ?? null}
          hintPath={activeHint?.path ?? null}
          onArrowTap={handleArrowTap}
          disabled={isPaused || !!victoryData}
        />

        {/* Graceful Unsolvable / Stuck Banner */}
        {isStuck && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-amber-900 flex items-center gap-3 animate-pop-in">
            <span>No clear exits left.</span>
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="font-semibold underline hover:text-amber-700 cursor-pointer disabled:opacity-40"
            >
              Undo
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="font-semibold underline hover:text-amber-700 cursor-pointer"
            >
              Restart
            </button>
          </div>
        )}
      </main>

      {/* Bottom Action Controls */}
      <footer className="shrink-0 pt-1 pb-1">
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-md mx-auto">
          <button
            type="button"
            onClick={handleRestart}
            className="h-12 sm:h-13 rounded-2xl bg-white border border-slate-200 shadow-[0_3px_0_#CBD5E1] active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>

          <button
            type="button"
            onClick={handleUndo}
            disabled={history.length === 0}
            className="h-12 sm:h-13 rounded-2xl bg-white border border-slate-200 shadow-[0_3px_0_#CBD5E1] active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] disabled:opacity-45 disabled:active:translate-y-0 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={coins < HINT_COST && freeHintUsed}
            className="h-12 sm:h-13 rounded-2xl bg-[#0F172A] text-white shadow-[0_3px_0_#020617] active:translate-y-[2px] active:shadow-[0_1px_0_#020617] disabled:opacity-45 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm font-semibold hover:bg-slate-800 transition-all cursor-pointer"
          >
            <Lightbulb className="w-4 h-4 text-amber-400" />
            <span>Hint</span>
            <span className="font-mono-num text-xs text-amber-300">
              ({hintButtonLabel})
            </span>
          </button>
        </div>
      </footer>

      {/* Pause Modal */}
      {isPaused && !victoryData && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pause-title"
        >
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-slate-200 animate-pop-in">
            <h2 id="pause-title" className="font-display text-2xl font-bold text-[#0F172A] text-center">
              Game Paused
            </h2>
            <p className="text-sm text-slate-500 text-center mt-1">
              {level.isDaily ? 'Daily Challenge' : `Level ${level.levelNumber} · ${level.title}`}
            </p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPaused(false);
                }}
                className="h-12 rounded-2xl bg-[#2563EB] text-white font-semibold shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="h-12 rounded-2xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart Level</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setIsPaused(false);
                  onOpenTutorial();
                }}
                className="h-12 rounded-2xl bg-slate-100 text-slate-800 font-semibold hover:bg-slate-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <HelpCircle className="w-4 h-4" />
                <span>How to Play</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="h-12 rounded-2xl bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Main Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Celebration Modal */}
      {victoryData && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
        >
          <div className="bg-white rounded-3xl w-full max-w-sm p-6 sm:p-7 shadow-2xl border border-slate-200 animate-pop-in text-center">
            <div className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">
              {level.isDaily ? 'Daily Challenge Cleared' : `Level ${level.levelNumber} Complete`}
            </div>
            <h2 id="victory-title" className="font-display text-3xl font-extrabold text-[#0F172A] mt-1">
              Board Cleared!
            </h2>

            {/* Animated Stars */}
            <div className="flex items-center justify-center gap-3 my-5">
              {[0, 1, 2].map((idx) => {
                const earned = idx < victoryData.stars;
                return (
                  <div
                    key={idx}
                    style={{ animationDelay: `${100 + idx * 140}ms` }}
                    className={`animate-star-pop ${idx === 1 ? '-translate-y-2' : ''}`}
                  >
                    <Star
                      className={`w-12 h-12 ${
                        earned
                          ? 'fill-amber-400 text-amber-500 drop-shadow-sm'
                          : 'fill-slate-100 text-slate-300'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* Score & Coins Summary */}
            <div className="grid grid-cols-2 gap-3 bg-[#F6F8FB] rounded-2xl p-3.5 border border-slate-200/70">
              <div>
                <div className="text-xs text-slate-500">Score</div>
                <div className="font-mono-num text-lg font-bold text-[#0F172A]">
                  {victoryData.score}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Coins Earned</div>
                <div className="font-mono-num text-lg font-bold text-amber-600 inline-flex items-center gap-1 justify-center">
                  <Coins className="w-4 h-4" />+{victoryData.coinsEarned}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-500 mt-3 font-mono-num">
              Moves: {moves} · Optimal: {level.optimalMoves}
            </div>

            {/* Newly Unlocked Achievements */}
            {victoryData.newAchievements.length > 0 && (
              <div className="mt-4 bg-emerald-50 border border-emerald-200 rounded-2xl p-3 text-left">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
                  <Trophy className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Achievement Unlocked!</span>
                </div>
                {victoryData.newAchievements.map((ach) => (
                  <div key={ach.id} className="text-xs text-emerald-700 mt-1">
                    {ach.title} (+{ach.rewardCoins} coins)
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              {!level.isDaily && level.levelNumber < TOTAL_LEVELS ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNextLevel();
                  }}
                  className="h-12 rounded-2xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold shadow-[0_4px_0_#C2410C] active:translate-y-[2px] active:shadow-[0_2px_0_#C2410C] flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  <span>Next Level</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onExitToMenu();
                  }}
                  className="h-12 rounded-2xl bg-[#2563EB] text-white font-bold shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF] flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Back to Menu</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="h-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onExitToMenu();
                  }}
                  className="h-11 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>Menu</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
