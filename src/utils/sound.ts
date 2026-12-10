class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    delaySec = 0,
    volume = 0.08
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec);
    } catch {
      // Ignore audio errors
    }
  }

  playStart() {
    this.playTone(330, 0.08, 'square', 0, 0.06);
    this.playTone(440, 0.08, 'square', 0.08, 0.06);
    this.playTone(554, 0.14, 'square', 0.16, 0.07);
  }

  playSlash() {
    this.playTone(520, 0.06, 'square', 0, 0.07);
    this.playTone(784, 0.11, 'triangle', 0.06, 0.08);
    this.playTone(1046, 0.14, 'square', 0.13, 0.06);
  }

  playHit() {
    this.playTone(170, 0.1, 'sawtooth', 0, 0.08);
    this.playTone(110, 0.16, 'sawtooth', 0.08, 0.08);
  }

  playTick() {
    this.playTone(680, 0.03, 'square', 0, 0.03);
  }

  playVictory() {
    this.playTone(440, 0.1, 'square', 0, 0.06);
    this.playTone(554, 0.1, 'square', 0.1, 0.06);
    this.playTone(659, 0.1, 'square', 0.2, 0.06);
    this.playTone(880, 0.24, 'triangle', 0.3, 0.08);
  }

  playHoofstep() {
    this.playTone(135 + Math.random() * 25, 0.035, 'triangle', 0, 0.03);
  }
}

export const soundFx = new ChiptuneAudio();
