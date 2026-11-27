import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Coins,
  Grid3X3,
  HelpCircle,
  Play,
  Settings,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  CheckCircle2,
  Gift,
} from 'lucide-react';
import { getDifficultyForLevel, getDifficultyLabel } from '../game/engine';
import { soundEngine } from '../game/sound';
import { getCountdownToMidnight, getTodayDateString, getTotalStars } from '../game/storage';
import { PlayerProgress } from '../game/types';
import { ArrowsLogo } from './ArrowsLogo';

interface MainMenuProps {
  progress: PlayerProgress;
  onPlayCurrent: () => void;
  onOpenLevels: () => void;
  onOpenDaily: () => void;
  onOpenTutorial: () => void;
  onOpenAchievements: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onClaimDailyLoginBonus: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  progress,
  onPlayCurrent,
  onOpenLevels,
  onOpenDaily,
  onOpenTutorial,
  onOpenAchievements,
  onOpenSettings,
  onToggleSound,
  onClaimDailyLoginBonus,
}) => {
  const [countdown, setCountdown] = useState(getCountdownToMidnight);
  const today = getTodayDateString();
  const isDailyDone = progress.daily.completedDates.includes(today);
  const canClaimDailyLogin = progress.daily.lastRewardClaimDate !== today;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const totalStars = getTotalStars(progress);
  const completedCount = Object.keys(progress.completedLevels).length;
  const currentTier = getDifficultyLabel(getDifficultyForLevel(progress.currentLevel));

  return (
    <div className="min-h-[100dvh] bg-[#F6F8FB] text-[#0F172A] flex flex-col justify-between px-4 py-5 sm:py-8 max-w-4xl mx-auto w-full">
      {/* Top Utility Row */}
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-sm font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
            <span className="font-mono-num">{totalStars}</span>
            <span className="text-slate-400 font-mono-num">/ 300</span>
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
            <Coins className="w-4 h-4 text-amber-500" />
            <span className="font-mono-num">{progress.coins}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onToggleSound();
            }}
            aria-label={progress.settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="h-11 w-11 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
          >
            {progress.settings.soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5 text-slate-400" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenSettings();
            }}
            aria-label="Open settings"
            className="h-11 w-11 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition-all cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Hero Centerpiece & Primary Actions */}
      <main className="flex-1 flex flex-col items-center justify-center py-6 gap-7 sm:gap-9">
        <div className="flex flex-col items-center text-center gap-3">
          <ArrowsLogo size="lg" />
          <p className="text-sm sm:text-base text-slate-500 max-w-md text-balance">
            Trace clear paths, navigate walls and deflectors, and guide every arrow off the board.
          </p>
        </div>

        {/* Decorative Interactive Mini-Preview Motifs */}
        <div
          className="grid grid-cols-4 gap-2 p-3 bg-white rounded-3xl border border-slate-200/80 shadow-[0_12px_30px_-10px_rgba(15,23,42,0.1)]"
          aria-hidden="true"
        >
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#2563EB] shadow-[0_3px_0_#1E40AF] flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="w-7 h-7" fill="none">
              <path d="M20 31V9.5M20 9.5L11.5 18M20 9.5L28.5 18" stroke="#FFF" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="w-8 h-8" fill="none">
              <line x1="9" y1="31" x2="31" y2="9" stroke="#0284C7" strokeWidth="5.5" strokeLinecap="round" />
            </svg>
          </div>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#F97316] shadow-[0_3px_0_#C2410C] flex items-center justify-center">
            <svg viewBox="0 0 40 40" className="w-7 h-7 rotate-90" fill="none">
              <path d="M20 31V9.5M20 9.5L11.5 18M20 9.5L28.5 18" stroke="#FFF" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-[#0F172A] flex items-center justify-center">
            <div className="w-4 h-4 rounded-sm bg-slate-800 border border-slate-700" />
          </div>
        </div>

        {/* Primary Play & Feature Grid */}
        <div className="w-full max-w-md flex flex-col gap-3">
          {/* Primary Play CTA */}
          <button
            type="button"
            onClick={() => {
              soundEngine.unlockAudio();
              soundEngine.playClick();
              onPlayCurrent();
            }}
            className="w-full h-15 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-[0_5px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_3px_0_#1E40AF] transition-all flex items-center justify-between px-6 cursor-pointer"
          >
            <div className="text-left">
              <div className="font-display text-xl font-bold leading-tight">
                Play Level {progress.currentLevel}
              </div>
              <div className="text-xs text-blue-100 font-medium">
                {currentTier} · {completedCount}/100 cleared
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </div>
          </button>

          {/* Daily Gift Claim Banner (when unclaimed today) */}
          {canClaimDailyLogin && (
            <button
              type="button"
              onClick={() => {
                soundEngine.unlockAudio();
                soundEngine.playUnlock();
                onClaimDailyLoginBonus();
              }}
              className="w-full h-12 rounded-2xl bg-[#FFEDD5] hover:bg-[#FED7AA] border border-orange-200 text-[#9A3412] font-semibold text-sm flex items-center justify-between px-4 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#F97316]" />
                <span>Claim Daily Reward</span>
              </span>
              <span className="font-mono-num font-bold text-[#EA580C]">+25 Coins</span>
            </button>
          )}

          {/* Secondary Action Cards */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenLevels();
              }}
              className="h-22 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200/90 shadow-[0_3px_0_#CBD5E1] active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] p-4 flex flex-col justify-between text-left transition-all cursor-pointer"
            >
              <Grid3X3 className="w-5 h-5 text-[#2563EB]" />
              <div>
                <div className="font-display font-bold text-base text-[#0F172A]">Levels</div>
                <div className="text-xs text-slate-500">100 Puzzles</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenDaily();
              }}
              className="h-22 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200/90 shadow-[0_3px_0_#CBD5E1] active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] p-4 flex flex-col justify-between text-left transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between w-full">
                <Calendar className="w-5 h-5 text-[#F97316]" />
                {isDailyDone && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
              </div>
              <div>
                <div className="font-display font-bold text-base text-[#0F172A]">
                  Daily Challenge
                </div>
                <div className="text-xs text-slate-500 font-mono-num">
                  {isDailyDone ? `Next in ${countdown}` : `Ends ${countdown}`}
                </div>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenTutorial();
              }}
              className="h-12 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200/90 shadow-xs px-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-slate-500" />
              <span>How to Play</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenAchievements();
              }}
              className="h-12 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200/90 shadow-xs px-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>
                Badges ({progress.unlockedAchievements.length}/8)
              </span>
            </button>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-slate-400">
        Tap arrows to clear · R Restart · Z Undo · H Hint
      </footer>
    </div>
  );
};
