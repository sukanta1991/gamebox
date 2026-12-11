export interface Tone {
  readonly type: OscillatorType;
  readonly fromHz: number;
  readonly toHz: number;
  readonly ms: number;
  readonly gain: number;
  readonly delayMs?: number;
}

/** Synthesizes short effects with WebAudio, so the extension ships no audio files. */
export class AudioSynth {
  muted = false;
  private context: AudioContext | undefined;

  /** Browsers only allow audio after a user gesture; call from key/pointer handlers. */
  unlock(): void {
    if (!this.context) {
      if (typeof AudioContext !== 'undefined') {
        this.context = new AudioContext();
      }
    } else if (this.context.state === 'suspended') {
      void this.context.resume();
    }
  }

  play(tones: readonly Tone[]): void {
    const ctx = this.context;
    if (this.muted || !ctx || ctx.state !== 'running') {
      return;
    }
    for (const tone of tones) {
      const start = ctx.currentTime + (tone.delayMs ?? 0) / 1000;
      const end = start + tone.ms / 1000;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = tone.type;
      oscillator.frequency.setValueAtTime(tone.fromHz, start);
      oscillator.frequency.exponentialRampToValueAtTime(tone.toHz, end);
      gain.gain.setValueAtTime(tone.gain, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(end);
    }
  }

  dispose(): void {
    void this.context?.close();
    this.context = undefined;
  }
}
