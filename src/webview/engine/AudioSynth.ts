export type SoundName = 'jump' | 'duck' | 'milestone' | 'hit' | 'rocket';

interface Tone {
  readonly type: OscillatorType;
  readonly fromHz: number;
  readonly toHz: number;
  readonly ms: number;
  readonly gain: number;
  readonly delayMs?: number;
}

const SOUNDS: Readonly<Record<SoundName, readonly Tone[]>> = {
  jump: [{ type: 'square', fromHz: 420, toHz: 840, ms: 90, gain: 0.05 }],
  duck: [{ type: 'triangle', fromHz: 320, toHz: 180, ms: 70, gain: 0.06 }],
  milestone: [
    { type: 'square', fromHz: 880, toHz: 880, ms: 70, gain: 0.04 },
    { type: 'square', fromHz: 1320, toHz: 1320, ms: 120, gain: 0.04, delayMs: 80 },
  ],
  hit: [{ type: 'sawtooth', fromHz: 220, toHz: 50, ms: 280, gain: 0.07 }],
  rocket: [{ type: 'triangle', fromHz: 170, toHz: 90, ms: 200, gain: 0.04 }],
};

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

  play(name: SoundName): void {
    const ctx = this.context;
    if (this.muted || !ctx || ctx.state !== 'running') {
      return;
    }
    for (const tone of SOUNDS[name]) {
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
