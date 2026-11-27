import React, { useState } from 'react';
import { ArrowLeft, Lock, Star } from 'lucide-react';
import { soundEngine } from '../game/sound';
import { getTotalStars } from '../game/storage';
import { DifficultyTier, PlayerProgress } from '../game/types';

interface LevelSelectProps {
  progress: PlayerProgress;
  onSelectLevel: (levelNumber: number) => void;
  onBack: () => void;
}

const CHAPTERS: Array<{
  tier: DifficultyTier;
  label: string;
  range: [number, number];
  subtitle: string;
  accentClass: string;
}> = [
  {
    tier: 'BEGINNER',
    label: 'Beginner',
    range: [1, 20],
    subtitle: '4×4 to 5×5 grids · Core paths',
    accentClass: 'text-[#2563EB]',
  },
  {
    tier: 'EASY',
    label: 'Easy',
    range: [21, 40],
    subtitle: '5×5 to 6×6 grids · Maze walls',
    accentClass: 'text-emerald-600',
  },
  {
    tier: 'INTERMEDIATE',
    label: 'Intermediate',
    range: [41, 60],
    subtitle: '6×6 grids · 90° deflectors',
    accentClass: 'text-[#F97316]',
  },
  {
    tier: 'ADVANCED',
    label: 'Advanced',
    range: [61, 80],
    subtitle: '6×6 to 7×7 · Keys & lock gates',
    accentClass: 'text-violet-600',
  },
  {
    tier: 'EXPERT',
    label: 'Expert',
    range: [81, 100],
    subtitle: '7×7 grids · Master labyrinths',
    accentClass: 'text-[#0F172A]',
  },
];

export const LevelSelect: React.FC<LevelSelectProps> = ({
  progress,
  onSelectLevel,
  onBack,
}) => {
  const initialChapterIdx = Math.min(4, Math.floor((progress.currentLevel - 1) / 20));
  const [selectedChapterIdx, setSelectedChapterIdx] = useState(initialChapterIdx);

  const chapter = CHAPTERS[selectedChapterIdx];
  const [startLvl, endLvl] = chapter.range;
  const totalStars = getTotalStars(progress);

  const chapterStars = (() => {
    let s = 0;
    for (let i = startLvl; i <= endLvl; i++) {
      s += progress.completedLevels[i]?.stars ?? 0;
    }
    return s;
  })();

  return (
    <div className="min-h-[100dvh] bg-[#F6F8FB] text-[#0F172A] flex flex-col px-4 py-4 sm:py-6 max-w-3xl mx-auto w-full">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 pb-4">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          aria-label="Back to main menu"
          className="h-11 w-11 rounded-xl bg-white border border-slate-200/90 shadow-xs flex items-center justify-center text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="text-center">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
            Select Level
          </h1>
          <div className="text-xs text-slate-500 font-mono-num">
            {totalStars} / 300 Total Stars
          </div>
        </div>

        <div className="w-11" aria-hidden="true" />
      </header>

      {/* Chapter Segmented Tabs */}
      <div
        className="flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl overflow-x-auto no-scrollbar shrink-0"
        role="tablist"
        aria-label="Difficulty chapters"
      >
        {CHAPTERS.map((ch, idx) => {
          const active = idx === selectedChapterIdx;
          return (
            <button
              key={ch.tier}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                soundEngine.playClick();
                setSelectedChapterIdx(idx);
              }}
              className={`flex-1 min-w-fit px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              {ch.label}
            </button>
          );
        })}
      </div>

      {/* Chapter Subheader */}
      <div className="flex items-center justify-between py-4 px-1">
        <div>
          <h2 className={`font-display text-lg font-bold ${chapter.accentClass}`}>
            Levels {startLvl}–{endLvl}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">{chapter.subtitle}</p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-sm font-mono-num font-bold text-[#0F172A]">
          <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
          <span>{chapterStars} / 60</span>
        </div>
      </div>

      {/* 20-Level Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-5 gap-3 pb-8">
        {Array.from({ length: 20 }).map((_, offset) => {
          const levelNum = startLvl + offset;
          const record = progress.completedLevels[levelNum];
          const isUnlocked = levelNum <= progress.currentLevel;
          const isCurrent = levelNum === progress.currentLevel;

          return (
            <button
              key={levelNum}
              type="button"
              disabled={!isUnlocked}
              onClick={() => {
                soundEngine.unlockAudio();
                soundEngine.playClick();
                onSelectLevel(levelNum);
              }}
              aria-label={
                isUnlocked
                  ? `Level ${levelNum}${record ? `, ${record.stars} stars` : ''}`
                  : `Level ${levelNum} locked`
              }
              className={`h-20 sm:h-22 rounded-2xl flex flex-col items-center justify-center gap-1.5 transition-all ${
                !isUnlocked
                  ? 'bg-slate-100 border border-slate-200/70 text-slate-400 cursor-not-allowed'
                  : isCurrent
                    ? 'bg-[#2563EB] text-white shadow-[0_4px_0_#1E40AF] active:translate-y-[2px] active:shadow-[0_2px_0_#1E40AF] cursor-pointer'
                    : 'bg-white text-[#0F172A] border border-slate-200/90 shadow-[0_3px_0_#CBD5E1] hover:bg-slate-50 active:translate-y-[2px] active:shadow-[0_1px_0_#CBD5E1] cursor-pointer'
              }`}
            >
              {isUnlocked ? (
                <>
                  <span className="font-display text-xl font-bold font-mono-num leading-none">
                    {levelNum}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`w-3.5 h-3.5 ${
                          record && s <= record.stars
                            ? 'fill-amber-400 text-amber-400'
                            : isCurrent
                              ? 'fill-blue-400/40 text-blue-300/60'
                              : 'fill-slate-200 text-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4 text-slate-400" />
                  <span className="font-mono-num text-xs font-semibold text-slate-400">
                    {levelNum}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
