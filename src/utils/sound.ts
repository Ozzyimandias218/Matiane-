export type AudioScene = 'title' | 'playing' | 'riding' | 'results';

/**
 * Pure Web Audio synthesizer for:
 * 1) A gentle 3-voice chiptune background loop inspired by Georgian polyphony
 *    (slow tempo, modal scale, warm bass drone / bani, and ornamental top voice)
 *    that starts only on the first user gesture and fades smoothly across scenes.
 * 2) Complete pixel game SFX (press, correct, wrong, enemy hit, hoofbeats, unlock, victory).
 */
class ChiptuneAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private muted = false;
  private musicVolume = 0.35;
  private sfxVolume = 0.75;
  private scene: AudioScene = 'title';
  private unlocked = false;
  private loopTimer: number | null = null;
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.gain.value = 0;
        this.sfxGain.gain.value = this.muted ? 0 : this.sfxVolume;
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  /**
   * Unlocks Web Audio cleanly after first user tap/click/keydown.
   */
  unlockAndStartMusic() {
    if (this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.unlocked = true;
    this.syncGains();
    this.startLoop();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.syncGains();
  }

  setMusicVolume(vol: number) {
    this.musicVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
  }

  setSfxVolume(vol: number) {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
    this.syncGains();
  }

  setScene(scene: AudioScene) {
    if (this.scene === scene) return;
    this.scene = scene;
    this.syncGains();
  }

  private getTargetMusicGain(): number {
    if (this.muted || !this.unlocked || this.musicVolume <= 0.005) return 0;
    const sceneScale =
      this.scene === 'title'
        ? 0.55
        : this.scene === 'riding'
          ? 0.72
          : this.scene === 'results'
            ? 0.62
            : 0.42;
    return this.musicVolume * sceneScale * 0.22;
  }

  private syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.musicGain) {
      const targetMusic = this.getTargetMusicGain();
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.25);
    }
    if (this.sfxGain) {
      const targetSfx = this.muted ? 0 : this.sfxVolume;
      this.sfxGain.gain.cancelScheduledValues(now);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.04);
    }
  }

  private startLoop() {
    if (this.loopTimer !== null || typeof window === 'undefined') return;
    // 16-step Georgian modal phrase (Dorian/Mixolydian color, ~68 BPM slow step = 440ms)
    const bassDroneHz = [110, 110, 110, 110, 98, 98, 110, 110, 123.47, 123.47, 98, 98, 110, 110, 110, 110]; // A2 / G2 / B2
    const midVoiceHz = [329.63, 293.66, 261.63, 246.94, 220, 246.94, 293.66, 329.63, 392.0, 349.23, 329.63, 293.66, 261.63, 246.94, 220, 220]; // E4..A3
    const topOrnHz = [440, 0, 392, 0, 329.63, 0, 392, 440, 493.88, 0, 440, 0, 392, 349.23, 329.63, 0]; // Delicate high third/fifth counter-line

    const scheduleStep = () => {
      const ctx = this.ctx;
      const dest = this.musicGain;
      if (ctx && dest && this.unlocked && !this.muted && this.musicVolume > 0.01 && ctx.state === 'running') {
        const idx = this.stepIndex % 16;
        const now = ctx.currentTime + 0.02;

        // Voice 1: Bani (bass drone on every 2nd step)
        if (idx % 2 === 0) {
          this.playVoiceNote(ctx, dest, bassDroneHz[idx], 0.86, 'triangle', now, 0.42);
        }
        // Voice 2: Middle modal chant
        this.playVoiceNote(ctx, dest, midVoiceHz[idx], 0.4, 'sine', now, 0.28);
        // Voice 3: Soft upper ornamental chiptune echo
        if (topOrnHz[idx] > 0) {
          this.playVoiceNote(ctx, dest, topOrnHz[idx], 0.34, 'triangle', now + 0.03, 0.14);
        }
      }
      this.stepIndex = (this.stepIndex + 1) % 16;
    };

    scheduleStep();
    this.loopTimer = window.setInterval(scheduleStep, 440);
  }

  private playVoiceNote(
    ctx: AudioContext,
    dest: AudioNode,
    freq: number,
    durationSec: number,
    type: OscillatorType,
    startTime: number,
    peakGain: number
  ) {
    try {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(peakGain, startTime + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);
      osc.connect(env);
      env.connect(dest);
      osc.start(startTime);
      osc.stop(startTime + durationSec + 0.02);
    } catch {
      // Ignore Web Audio voice cleanup errors
    }
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    delaySec = 0,
    volume = 0.09
  ) {
    if (this.muted || this.sfxVolume <= 0.005) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    if (!this.unlocked) {
      this.unlocked = true;
      this.syncGains();
      this.startLoop();
    }
    try {
      const now = ctx.currentTime + delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.01);
    } catch {
      // Ignore audio errors
    }
  }

  playPress() {
    this.playTone(540, 0.04, 'square', 0, 0.045);
  }

  playStart() {
    this.playTone(330, 0.08, 'square', 0, 0.06);
    this.playTone(440, 0.08, 'square', 0.08, 0.06);
    this.playTone(554, 0.14, 'square', 0.16, 0.07);
  }

  playCorrect() {
    this.playTone(523.25, 0.07, 'square', 0, 0.07);
    this.playTone(659.25, 0.08, 'triangle', 0.07, 0.08);
    this.playTone(783.99, 0.15, 'square', 0.14, 0.07);
  }

  playSlash() {
    this.playTone(520, 0.06, 'square', 0, 0.07);
    this.playTone(784, 0.11, 'triangle', 0.06, 0.08);
    this.playTone(1046, 0.14, 'square', 0.13, 0.06);
  }

  playWrong() {
    this.playTone(233.08, 0.11, 'sawtooth', 0, 0.065);
    this.playTone(174.61, 0.18, 'triangle', 0.09, 0.07);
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

  playUnlock() {
    this.playTone(440, 0.07, 'triangle', 0, 0.07);
    this.playTone(587.33, 0.07, 'triangle', 0.06, 0.07);
    this.playTone(880, 0.18, 'square', 0.12, 0.06);
  }

  playHoofstep() {
    this.playTone(135 + Math.random() * 25, 0.035, 'triangle', 0, 0.035);
  }
}

export const soundFx = new ChiptuneAudioEngine();
