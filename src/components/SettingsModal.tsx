import React, { useState } from 'react';
import {
  HelpCircle,
  Info,
  Music,
  Smartphone,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/sound';
import { GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onOpenTutorial: () => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  onOpenTutorial,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const toggleSetting = (key: keyof GameSettings) => {
    soundEngine.unlockAudio();
    soundEngine.playClick();
    onUpdateSettings({
      ...settings,
      [key]: !settings[key],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-sm p-6 shadow-2xl border border-slate-200 animate-pop-in">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <h2 id="settings-title" className="font-display text-xl font-bold text-[#0F172A]">
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            aria-label="Close settings"
            className="h-10 w-10 rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toggle Controls */}
        <div className="mt-4 space-y-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => toggleSetting('soundEnabled')}
            className="w-full h-13 px-4 rounded-2xl bg-[#F6F8FB] border border-slate-200/70 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-3 text-sm font-semibold text-[#0F172A]">
              <Volume2 className="w-4 h-4 text-[#2563EB]" />
              <span>Sound Effects</span>
            </span>
            <span
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                settings.soundEnabled ? 'bg-[#2563EB] justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.musicEnabled}
            onClick={() => toggleSetting('musicEnabled')}
            className="w-full h-13 px-4 rounded-2xl bg-[#F6F8FB] border border-slate-200/70 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-3 text-sm font-semibold text-[#0F172A]">
              <Music className="w-4 h-4 text-[#F97316]" />
              <span>Ambient Music</span>
            </span>
            <span
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                settings.musicEnabled ? 'bg-[#2563EB] justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.vibrationEnabled}
            onClick={() => toggleSetting('vibrationEnabled')}
            className="w-full h-13 px-4 rounded-2xl bg-[#F6F8FB] border border-slate-200/70 flex items-center justify-between cursor-pointer hover:bg-slate-100 transition-colors"
          >
            <span className="inline-flex items-center gap-3 text-sm font-semibold text-[#0F172A]">
              <Smartphone className="w-4 h-4 text-emerald-600" />
              <span>Vibration</span>
            </span>
            <span
              className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                settings.vibrationEnabled ? 'bg-[#2563EB] justify-end' : 'bg-slate-300 justify-start'
              }`}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
            </span>
          </button>
        </div>

        {/* Utility Links */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
              onOpenTutorial();
            }}
            className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-sm font-semibold text-slate-700 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-slate-500" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowAbout((v) => !v);
            }}
            className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 flex items-center gap-3 text-sm font-semibold text-slate-700 cursor-pointer"
          >
            <Info className="w-4 h-4 text-slate-500" />
            <span>About ARROWS</span>
          </button>

          {showAbout && (
            <div className="rounded-2xl bg-[#F6F8FB] p-3.5 text-xs text-slate-600 leading-relaxed border border-slate-200/70">
              <strong className="text-[#0F172A]">ARROWS</strong> is an original spatial maze puzzle game featuring 100 verified levels across 5 difficulty chapters, daily puzzles, 90° optical deflectors, and key-lock mechanics. All progress is stored locally in your browser.
            </div>
          )}

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setConfirmReset(true);
              }}
              className="w-full h-11 px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200/70 flex items-center gap-3 text-sm font-semibold text-red-700 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Reset Progress</span>
            </button>
          ) : (
            <div className="rounded-2xl bg-red-50 border border-red-200 p-3.5 space-y-2.5">
              <p className="text-xs font-semibold text-red-800">
                Reset all levels, stars, coins, and badges? This cannot be undone.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setConfirmReset(false);
                  }}
                  className="h-9 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playBlocked();
                    onResetProgress();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="h-9 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Yes, Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
