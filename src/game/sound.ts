class SoundEngine {
  private ctx: AudioContext | null = null;
  private soundEnabled = true;
  private musicEnabled = false;
  private vibrationEnabled = true;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncSettings(sound: boolean, music: boolean, vibration: boolean): void {
    this.soundEnabled = sound;
    this.vibrationEnabled = vibration;
    if (music !== this.musicEnabled) {
      this.musicEnabled = music;
      if (music) {
        this.startMusicLoop();
      } else {
        this.stopMusicLoop();
      }
    }
  }

  public unlockAudio(): void {
    this.ensureContext();
    if (this.musicEnabled && this.musicTimer === null) {
      this.startMusicLoop();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    slideToFreq?: number
  ): void {
    if (!this.soundEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(slideToFreq, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(540, 0.055, 'sine', 0.06, 0, 420);
  }

  public playArrowExit(combo = 0): void {
    const scale = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99];
    const base = scale[combo % scale.length];
    this.playTone(base, 0.14, 'triangle', 0.1, 0, base * 1.25);
    this.playTone(base * 1.5, 0.16, 'sine', 0.05, 0.04);
    this.vibrate(12);
  }

  public playBlocked(): void {
    this.playTone(155, 0.11, 'triangle', 0.11, 0, 98);
    this.vibrate([18, 28, 18]);
  }

  public playUnlock(): void {
    this.playTone(523.25, 0.18, 'sine', 0.09, 0);
    this.playTone(659.25, 0.22, 'sine', 0.09, 0.07);
    this.playTone(783.99, 0.28, 'triangle', 0.08, 0.14);
    this.vibrate(25);
  }

  public playHint(): void {
    this.playTone(660, 0.12, 'sine', 0.07, 0);
    this.playTone(880, 0.18, 'sine', 0.06, 0.08);
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.28, 'triangle', 0.1, idx * 0.08);
    });
    this.vibrate([20, 40, 30]);
  }

  public playStar(index: number): void {
    const notes = [659.25, 783.99, 1046.5];
    this.playTone(notes[index % notes.length], 0.2, 'sine', 0.09, 0);
  }

  public vibrate(pattern: number | number[]): void {
    if (!this.vibrationEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    const pattern = [0, 2, 4, 3, 1, 4, 5, 2];

    const playAmbientNote = () => {
      if (!this.musicEnabled) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const freq = pentatonic[pattern[this.musicStep % pattern.length]];
      this.musicStep++;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.028, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.85);
    };

    this.musicTimer = window.setInterval(playAmbientNote, 1350);
  }

  public stopMusicLoop(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new SoundEngine();
