/** All Snake tunables. Units: logical pixels, grid cells, milliseconds and ticks. Not exact phone values. */

export const WIDTH = 84;
export const HEIGHT = 48;

export const CELL = 4;
export const COLS = 20;
export const ROWS = 9;
export const CELLS = COLS * ROWS;

/** Top-left pixel of the playfield; the frame sits 2px outside it, leaving a 1px gap like each cell's own gap. */
export const FIELD_X = 2;
export const FIELD_Y = 10;
/** Top strip above the frame for the bonus critter and its timer. */
export const STRIP_HEIGHT = 8;

export const MAX_LEVEL = 9;
/** Milliseconds per move, indexed by level (index 0 unused). */
export const TICK_MS_BY_LEVEL: readonly number[] = [0, 330, 280, 235, 195, 160, 130, 105, 85, 70];
export const FOODS_PER_LEVEL_UP = 10;
export const LEVEL_UP_FLASH_MS = 600;

export const BONUS = {
  everyFoods: 5,
  lifetimeTicks: 40,
  /** Points = level × multiplier; the multiplier falls from max to min as the timer runs out. */
  minMultiplier: 2,
  maxMultiplier: 10,
  kinds: 4,
} as const;

export const START_LENGTH = 5;
export const MAX_QUEUED_TURNS = 2;
export const DEATH_BLINK_MS = 1000;
export const BLINK_PERIOD_MS = 125;
