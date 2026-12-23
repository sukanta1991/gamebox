import type { DebugDashDifficulty } from './manifest';

/** All Debug Dash tunables. Units: logical pixels, grid cells, cells per second and milliseconds. */

export const CELL = 10;
export const COLS = 31;
export const ROWS = 15;
export const CELLS = COLS * ROWS;

export const FIELD_X = 2;
/** The strip above the field shows lives, the freeze timer and the level. */
export const FIELD_Y = 13;
export const WIDTH = COLS * CELL + FIELD_X * 2;
export const HEIGHT = FIELD_Y + ROWS * CELL + 2;

/** Updates are split into steps this short so nothing moves far enough to skip a contact. */
export const MAX_STEP_MS = 20;
/** Longest time simulated per update; the rest of a longer stall is dropped. */
export const MAX_UPDATE_MS = 250;

export const ROBOT_SPEED = 6;
export const COFFEE_SPEED_FACTOR = 1.25;
/** Bugs never outrun the robot. */
export const MAX_BUG_SPEED = 5.8;
export const BUG_SPEED_PER_LEVEL = 0.05;
export const MAX_BUG_SPEED_BONUS = 0.25;
export const ANT_CHASE_FACTOR = 1.1;
export const SPIDER_SPEED_FACTOR = 0.9;
/** With this few fragments left the spider roams the whole maze, so it cannot camp on the last ones. */
export const SPIDER_ROAM_FRAGMENTS = 15;

/** Robot and bug touch when closer than this, measured along the corridors. */
export const CONTACT_CELLS = 0.6;

export const START_LIVES = 3;
export const EXTRA_LIFE_SCORE = 5000;

export const POINTS = {
  fragment: 5,
  breakpoint: 25,
  coffee: 150,
  /** Per consecutive squash within one freeze; the last value repeats. */
  squash: [100, 200, 300],
  /** Multiplied by the level. */
  clear: 250,
} as const;

export const COFFEE = {
  firstMs: 12_000,
  everyMs: 20_000,
  lifetimeMs: 8000,
  boostMs: 4000,
} as const;

/** Bugs hold still and cannot hurt the robot for this long after a start. */
export const GRACE_MS = 1500;
export const HIT_MS = 1000;
export const CLEARED_MS = 1400;
export const HATCH_MS = 6000;
/** An egg waits while the robot is closer than this many cells. */
export const HATCH_CLEARANCE = 4;
/** A goto pad stays shut while an active bug is closer than this many cells to its exit. */
export const PAD_CLEARANCE = 3;
export const FREEZE_WARNING_MS = 1500;
export const BLINK_PERIOD_MS = 150;

export interface DifficultyTuning {
  readonly bugSpeed: number;
  /** The beetle walks for `walkMs`, then rests for `restMs`. */
  readonly walkMs: number;
  readonly restMs: number;
  /** How many cells ahead the ant and the spider can see. */
  readonly sight: number;
  readonly freezeMs: number;
}

export const DIFFICULTY: Readonly<Record<DebugDashDifficulty, DifficultyTuning>> = {
  easy: { bugSpeed: 3.4, walkMs: 4000, restMs: 2400, sight: 6, freezeMs: 7000 },
  normal: { bugSpeed: 4.2, walkMs: 5000, restMs: 1700, sight: 9, freezeMs: 5500 },
  hard: { bugSpeed: 5, walkMs: 7000, restMs: 1000, sight: 14, freezeMs: 4000 },
};
