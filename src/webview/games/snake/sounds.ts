import type { Tone } from '../../engine/AudioSynth';
import type { SnakeEvent } from './World';

export const SOUNDS: Readonly<Record<SnakeEvent, readonly Tone[]>> = {
  eat: [{ type: 'square', fromHz: 1760, toHz: 1760, ms: 40, gain: 0.04 }],
  bonus: [
    { type: 'square', fromHz: 1320, toHz: 1320, ms: 50, gain: 0.04 },
    { type: 'square', fromHz: 1760, toHz: 1760, ms: 80, gain: 0.04, delayMs: 60 },
  ],
  levelUp: [
    { type: 'square', fromHz: 880, toHz: 880, ms: 60, gain: 0.04 },
    { type: 'square', fromHz: 1175, toHz: 1175, ms: 60, gain: 0.04, delayMs: 70 },
    { type: 'square', fromHz: 1568, toHz: 1568, ms: 90, gain: 0.04, delayMs: 140 },
  ],
  crash: [{ type: 'square', fromHz: 440, toHz: 110, ms: 350, gain: 0.06 }],
};
