import type { Tone } from '../../engine/AudioSynth';
import type { DebugDashEvent } from './World';

export const SOUNDS: Readonly<Record<DebugDashEvent, readonly Tone[]>> = {
  fragment: [{ type: 'triangle', fromHz: 2100, toHz: 1900, ms: 18, gain: 0.03 }],
  freeze: [
    { type: 'square', fromHz: 1240, toHz: 620, ms: 90, gain: 0.03 },
    { type: 'sine', fromHz: 310, toHz: 310, ms: 260, gain: 0.07, delayMs: 90 },
  ],
  squash: [
    { type: 'sawtooth', fromHz: 260, toHz: 90, ms: 90, gain: 0.06 },
    { type: 'triangle', fromHz: 980, toHz: 1470, ms: 90, gain: 0.05, delayMs: 80 },
  ],
  coffee: [
    { type: 'sine', fromHz: 330, toHz: 495, ms: 120, gain: 0.08 },
    { type: 'sine', fromHz: 495, toHz: 660, ms: 140, gain: 0.08, delayMs: 110 },
  ],
  pad: [{ type: 'sine', fromHz: 1500, toHz: 375, ms: 130, gain: 0.05 }],
  hit: [
    { type: 'sawtooth', fromHz: 190, toHz: 60, ms: 220, gain: 0.07 },
    { type: 'square', fromHz: 95, toHz: 48, ms: 320, gain: 0.05, delayMs: 180 },
  ],
  extraLife: [
    { type: 'triangle', fromHz: 740, toHz: 740, ms: 70, gain: 0.06 },
    { type: 'triangle', fromHz: 1110, toHz: 1110, ms: 160, gain: 0.06, delayMs: 80 },
  ],
  clear: [
    { type: 'triangle', fromHz: 370, toHz: 370, ms: 90, gain: 0.07 },
    { type: 'triangle', fromHz: 555, toHz: 555, ms: 90, gain: 0.07, delayMs: 100 },
    { type: 'triangle', fromHz: 925, toHz: 925, ms: 240, gain: 0.07, delayMs: 200 },
  ],
  gameOver: [{ type: 'triangle', fromHz: 280, toHz: 70, ms: 600, gain: 0.07 }],
};
