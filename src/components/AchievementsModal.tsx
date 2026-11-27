import React from 'react';
import { Award, CheckCircle2, Coins, Compass, Flame, Shield, Star, X, Zap } from 'lucide-react';
import { soundEngine } from '../game/sound';
import { ACHIEVEMENTS } from '../game/storage';
import { AchievementDef } from '../game/types';

interface AchievementsModalProps {
  unlockedIds: string[];
  onClose: () => void;
}

function AchievementIcon({ icon, unlocked }: { icon: AchievementDef['icon']; unlocked: boolean }) {
  const cls = `w-5 h-5 ${unlocked ? 'text-amber-600' : 'text-slate-400'}`;
  switch (icon) {
    case 'star':
      return <Star className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    default:
      return <Award className={cls} />;
  }
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  unlockedIds,
  onClose,
}) => {
  const unlockedSet = new Set(unlockedIds);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="badges-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-md max-h-[85dvh] flex flex-col shadow-2xl border border-slate-200 animate-pop-in">
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-slate-100">
          <div>
            <h2 id="badges-title" className="font-display text-xl font-bold text-[#0F172A]">
              Badges & Milestones
            </h2>
            <div className="text-xs text-slate-500 font-mono-num">
              {unlockedIds.length} / {ACHIEVEMENTS.length} Unlocked
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close badges"
            className="h-10 w-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-2.5">
          {ACHIEVEMENTS.map((ach) => {
            const isUnlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-2xl p-3.5 border flex items-center gap-3.5 ${
                  isUnlocked
                    ? 'bg-amber-50/70 border-amber-200/80'
                    : 'bg-[#F6F8FB] border-slate-200/70 opacity-75'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                    isUnlocked ? 'bg-amber-100' : 'bg-slate-200/80'
                  }`}
                >
                  <AchievementIcon icon={ach.icon} unlocked={isUnlocked} />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm text-[#0F172A] truncate">
                      {ach.title}
                    </span>
                    {isUnlocked && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">{ach.description}</div>
                </div>

                <div className="shrink-0 inline-flex items-center gap-1 font-mono-num text-xs font-bold text-amber-600">
                  <Coins className="w-3.5 h-3.5" />
                  <span>+{ach.rewardCoins}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
