class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.06,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(580, 0.045, 'triangle', 0.035);
  }

  public playWindowOpen() {
    this.playTone(420, 0.07, 'sine', 0.04);
    this.playTone(620, 0.09, 'sine', 0.035, 0.045);
  }

  public playError() {
    this.playTone(210, 0.14, 'sawtooth', 0.045);
    this.playTone(170, 0.16, 'sawtooth', 0.04, 0.08);
  }

  public playObjectiveDone() {
    this.playTone(523.25, 0.1, 'sine', 0.05);
    this.playTone(659.25, 0.14, 'sine', 0.05, 0.07);
  }

  public playMissionComplete() {
    this.playTone(523.25, 0.12, 'triangle', 0.06, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.06, 0.09);
    this.playTone(783.99, 0.16, 'triangle', 0.06, 0.18);
    this.playTone(1046.5, 0.28, 'sine', 0.07, 0.28);
  }
}

export const soundEngine = new SoundEngine();
