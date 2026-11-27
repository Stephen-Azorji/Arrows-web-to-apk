import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, X, ArrowRight } from 'lucide-react';
import { isLevelComplete, traceArrowPath } from '../game/engine';
import { getTutorialLevels } from '../game/generator';
import { soundEngine } from '../game/sound';
import { ArrowPiece, PathResult } from '../game/types';
import { ExitingArrowInfo, PuzzleBoard } from './PuzzleBoard';

interface TutorialModalProps {
  onClose: () => void;
  onCompleteTutorial: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({
  onClose,
  onCompleteTutorial,
}) => {
  const steps = useMemo(() => getTutorialLevels(), []);
  const [stepIdx, setStepIdx] = useState(0);
  const currentStep = steps[stepIdx];

  const [arrows, setArrows] = useState<ArrowPiece[]>(() => currentStep.config.arrows);
  const [exitingArrows, setExitingArrows] = useState<ExitingArrowInfo[]>([]);
  const [blockedFeedback, setBlockedFeedback] = useState<{
    arrowId: string;
    dir: ArrowPiece['dir'];
    blockedR: number;
    blockedC: number;
    waypoints: PathResult['waypoints'];
    timestamp: number;
  } | null>(null);
  const [stepCleared, setStepCleared] = useState(false);

  useEffect(() => {
    setArrows(currentStep.config.arrows);
    setExitingArrows([]);
    setBlockedFeedback(null);
    setStepCleared(false);
  }, [currentStep]);

  const handleTap = (tapped: ArrowPiece) => {
    if (stepCleared) return;
    soundEngine.unlockAudio();
    const res = traceArrowPath(
      tapped,
      arrows,
      currentStep.config.tiles,
      currentStep.config.gridSize
    );

    if (res.canExit) {
      soundEngine.playArrowExit(0);
      const next = arrows.filter((a) => a.id !== tapped.id);
      setArrows(next);
      setBlockedFeedback(null);
      setExitingArrows((prev) => [...prev, { arrow: tapped, waypoints: res.waypoints }]);

      window.setTimeout(() => {
        setExitingArrows((prev) => prev.filter((item) => item.arrow.id !== tapped.id));
      }, 280);

      if (isLevelComplete(next)) {
        soundEngine.playWin();
        setStepCleared(true);
        if (stepIdx === steps.length - 1) {
          onCompleteTutorial();
        }
      }
    } else {
      soundEngine.playBlocked();
      const blockedAt = res.blockedAt ?? { r: tapped.r, c: tapped.c };
      const ts = Date.now();
      setBlockedFeedback({
        arrowId: tapped.id,
        dir: tapped.dir,
        blockedR: blockedAt.r,
        blockedC: blockedAt.c,
        waypoints: res.waypoints,
        timestamp: ts,
      });
      window.setTimeout(() => {
        setBlockedFeedback((curr) => (curr?.timestamp === ts ? null : curr));
      }, 360);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutorial-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl border border-slate-200 animate-pop-in my-auto">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-[#2563EB]">
              Interactive Guide · Step {stepIdx + 1} of {steps.length}
            </div>
            <h2 id="tutorial-title" className="font-display text-xl font-bold text-[#0F172A]">
              {currentStep.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close tutorial"
            className="h-10 w-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {currentStep.instruction}
        </p>

        {/* Step Progress Dots */}
        <div className="flex items-center gap-1.5 mt-3">
          {steps.map((s, idx) => (
            <button
              key={s.step}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setStepIdx(idx);
              }}
              aria-label={`Jump to tutorial step ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === stepIdx ? 'w-7 bg-[#2563EB]' : 'w-2.5 bg-slate-200 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>

        {/* Live Playable Mini-Board */}
        <div className="mt-4">
          <PuzzleBoard
            gridSize={currentStep.config.gridSize}
            tiles={currentStep.config.tiles}
            arrows={arrows}
            exitingArrows={exitingArrows}
            blockedFeedback={blockedFeedback}
            hintArrowId={null}
            hintPath={null}
            onArrowTap={handleTap}
            maxWidthClass="max-w-[270px]"
          />
        </div>

        {/* 5-Rule Compact Summary */}
        <div className="mt-4 bg-[#F6F8FB] rounded-2xl p-3 border border-slate-200/70 text-xs text-slate-600 space-y-1">
          <div className="font-semibold text-[#0F172A]">Quick Rules</div>
          <div>1. Spot each arrow&apos;s direction · 2. Tap to slide · 3. Clear blockers first</div>
          <div>4. Empty the board · 5. Fewer mistakes earn 3 stars!</div>
        </div>

        {/* Footer Actions */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setArrows(currentStep.config.arrows);
              setBlockedFeedback(null);
              setStepCleared(false);
            }}
            className="h-11 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset</span>
          </button>

          {stepCleared ? (
            stepIdx < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setStepIdx((i) => i + 1);
                }}
                className="h-11 px-5 rounded-xl bg-[#2563EB] text-white text-sm font-bold shadow-[0_3px_0_#1E40AF] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>Next Lesson</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onCompleteTutorial();
                  onClose();
                }}
                className="h-11 px-5 rounded-xl bg-emerald-600 text-white text-sm font-bold shadow-[0_3px_0_#047857] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Start Playing</span>
              </button>
            )
          ) : (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (stepIdx < steps.length - 1) {
                  setStepIdx((i) => i + 1);
                } else {
                  onClose();
                }
              }}
              className="h-11 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold cursor-pointer"
            >
              {stepIdx < steps.length - 1 ? 'Skip Step' : 'Done'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
