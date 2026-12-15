import type { Tone } from '../../engine/AudioSynth';
import type { PongEvent } from './World';

export const SOUNDS: Readonly<Record<PongEvent, readonly Tone[]>> = {
  paddle: [{ type: 'square', fromHz: 490, toHz: 490, ms: 50, gain: 0.04 }],
  wall: [{ type: 'square', fromHz: 245, toHz: 245, ms: 40, gain: 0.04 }],
  score: [
    { type: 'square', fromHz: 880, toHz: 880, ms: 60, gain: 0.04 },
    { type: 'square', fromHz: 1320, toHz: 1320, ms: 90, gain: 0.04, delayMs: 70 },
  ],
  miss: [{ type: 'square', fromHz: 330, toHz: 165, ms: 220, gain: 0.05 }],
  win: [
    { type: 'square', fromHz: 880, toHz: 880, ms: 80, gain: 0.04 },
    { type: 'square', fromHz: 1175, toHz: 1175, ms: 80, gain: 0.04, delayMs: 90 },
    { type: 'square', fromHz: 1568, toHz: 1568, ms: 160, gain: 0.04, delayMs: 180 },
  ],
  lose: [{ type: 'square', fromHz: 440, toHz: 110, ms: 450, gain: 0.06 }],
  powerup: [
    { type: 'square', fromHz: 660, toHz: 990, ms: 70, gain: 0.04 },
    { type: 'square', fromHz: 990, toHz: 1320, ms: 70, gain: 0.04, delayMs: 60 },
  ],
};
