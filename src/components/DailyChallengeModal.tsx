import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Coins, Flame, Play, X } from 'lucide-react';
import { soundEngine } from '../game/sound';
import { getCountdownToMidnight, getTodayDateString } from '../game/storage';
import { DailyProgress } from '../game/types';

interface DailyChallengeModalProps {
  daily: DailyProgress;
  onPlayDaily: () => void;
  onClose: () => void;
}

export const DailyChallengeModal: React.FC<DailyChallengeModalProps> = ({
  daily,
  onPlayDaily,
  onClose,
}) => {
  const [countdown, setCountdown] = useState(getCountdownToMidnight);
  const today = getTodayDateString();
  const isCompleted = daily.completedDates.includes(today);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-slate-200 animate-pop-in">
        <div className="flex items-start justify-between gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#FFEDD5] flex items-center justify-center">
            <Calendar className="w-6 h-6 text-[#F97316]" />
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close daily challenge"
            className="h-10 w-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4">
          <div className="text-xs font-semibold text-[#F97316]">
            Daily Challenge · {today}
          </div>
          <h2 id="daily-title" className="font-display text-2xl font-bold text-[#0F172A] mt-0.5">
            Today&apos;s Special Maze
          </h2>
          <p className="text-sm text-slate-600 mt-1.5">
            A unique 6×6 labyrinth featuring deflectors and key gates, refreshed every 24 hours.
          </p>
        </div>

        {/* Status & Metrics */}
        <div className="mt-5 grid grid-cols-2 gap-3 bg-[#F6F8FB] rounded-2xl p-4 border border-slate-200/70">
          <div>
            <div className="text-xs text-slate-500">Next Challenge</div>
            <div className="font-mono-num text-base font-bold text-[#0F172A] mt-0.5">
              {countdown}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Daily Streak</div>
            <div className="font-mono-num text-base font-bold text-[#0F172A] mt-0.5 inline-flex items-center gap-1">
              <Flame className="w-4 h-4 text-[#F97316]" />
              <span>{daily.streak} days</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Reward</div>
            <div className="font-mono-num text-sm font-bold text-amber-600 mt-0.5 inline-flex items-center gap-1">
              <Coins className="w-4 h-4" />
              <span>Up to 95</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Status</div>
            <div
              className={`text-sm font-bold mt-0.5 inline-flex items-center gap-1 ${
                isCompleted ? 'text-emerald-600' : 'text-[#2563EB]'
              }`}
            >
              {isCompleted ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Completed</span>
                </>
              ) : (
                <span>Ready</span>
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlockAudio();
            soundEngine.playClick();
            onPlayDaily();
          }}
          className="mt-5 w-full h-12 rounded-2xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold shadow-[0_4px_0_#C2410C] active:translate-y-[2px] active:shadow-[0_2px_0_#C2410C] flex items-center justify-center gap-2 cursor-pointer transition-all"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>{isCompleted ? 'Replay Today’s Puzzle' : 'Play Daily Puzzle'}</span>
        </button>
      </div>
    </div>
  );
};
