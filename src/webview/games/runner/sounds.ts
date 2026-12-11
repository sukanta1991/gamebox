import type { Tone } from '../../engine/AudioSynth';
import type { WorldEvent } from './World';

export const SOUNDS: Readonly<Record<WorldEvent, readonly Tone[]>> = {
  jump: [{ type: 'square', fromHz: 420, toHz: 840, ms: 90, gain: 0.05 }],
  duck: [{ type: 'triangle', fromHz: 320, toHz: 180, ms: 70, gain: 0.06 }],
  milestone: [
    { type: 'square', fromHz: 880, toHz: 880, ms: 70, gain: 0.04 },
    { type: 'square', fromHz: 1320, toHz: 1320, ms: 120, gain: 0.04, delayMs: 80 },
  ],
  hit: [{ type: 'sawtooth', fromHz: 220, toHz: 50, ms: 280, gain: 0.07 }],
  rocket: [{ type: 'triangle', fromHz: 170, toHz: 90, ms: 200, gain: 0.04 }],
};
