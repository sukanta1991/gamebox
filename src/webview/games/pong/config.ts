/** All Pong tunables. Units: logical pixels, pixels per second and milliseconds. */

export const WIDTH = 128;
export const HEIGHT = 72;

/** The court sits below a strip for the scoreboard; 1px walls are drawn just outside it. */
export const FIELD_TOP = 10;
export const FIELD_BOTTOM = HEIGHT - 2;
export const FIELD_HEIGHT = FIELD_BOTTOM - FIELD_TOP;

export const PADDLE_WIDTH = 3;
export const PADDLE_HEIGHT = 16;
export const PADDLE_MARGIN = 4;
export const PLAYER_X = PADDLE_MARGIN;
export const CPU_X = WIDTH - PADDLE_MARGIN - PADDLE_WIDTH;
export const PLAYER_SPEED = 80;

export const BALL_SIZE = 3;
export const BALL_START_SPEED = 70;
export const BALL_SPEED_UP = 6;
export const BALL_MAX_SPEED = 150;
/** A ball hitting the very edge of a paddle leaves at this angle from horizontal (radians, 60°). */
export const MAX_BOUNCE_ANGLE = Math.PI / 3;
/** Serves leave within this angle of horizontal (radians, 30°). */
export const MAX_SERVE_ANGLE = Math.PI / 6;

export const SERVE_DELAY_MS = 800;
export const MATCH_END_MS = 1200;
export const SCORE_FLASH_MS = 600;
export const BLINK_PERIOD_MS = 150;
/** Longest physics step, so a fast ball cannot skip through a paddle. */
export const MAX_STEP_MS = 8;

export const POINT_SCORE = 100;
/** Extra score for winning the match, per point the CPU did not win. */
export const WIN_BONUS_PER_LEAD_POINT = 50;

/** A rally must reach this many paddle hits before any bonus is paid for it. */
export const RALLY_BONUS_MIN_HITS = 4;
/** Score per paddle hit beyond the minimum, paid to the player when they win a long rally. */
export const RALLY_BONUS_PER_HIT = 10;

/** Fraction of the hitting paddle's own velocity added to the ball's vertical speed on a bounce. */
export const SPIN_FACTOR = 0.35;

/** Shortest and longest gap between a power-up despawning (or match start) and the next one spawning. */
export const POWERUP_SPAWN_MIN_MS = 6000;
export const POWERUP_SPAWN_MAX_MS = 14000;
/** A spawned power-up vanishes if left uncollected this long. */
export const POWERUP_LIFETIME_MS = 6000;
/** How long a collected power-up's effect lasts. */
export const POWERUP_DURATION_MS = 8000;
export const POWERUP_SIZE = 6;
/** Fraction of the court width/height the power-up may spawn within, centred on the court. */
export const POWERUP_REGION_X_MIN = 0.35;
export const POWERUP_REGION_X_MAX = 0.65;
export const POWERUP_MARGIN_Y = 10;

export const POWERUP_TYPES = ['grow', 'slow', 'fire'] as const;
export type PowerupType = (typeof POWERUP_TYPES)[number];

/** `grow` paddle height, in place of the normal `PADDLE_HEIGHT`. */
export const POWERUP_GROW_HEIGHT = 24;
/** Ball speed multipliers applied while `slow`/`fire` is active; the base velocity vector is unaffected. */
export const POWERUP_SLOW_SPEED_MULT = 0.6;
export const POWERUP_FIRE_SPEED_MULT = 1.35;

export interface CpuProfile {
  /** Paddle speed in px/s. */
  readonly speed: number;
  /** Each return aims up to this many px off the ball's height, picked at random. */
  readonly aimError: number;
  /** The CPU only starts tracking once the ball passes this fraction of the court width. */
  readonly reactAt: number;
  /** The CPU stops moving when this close to its aim point. */
  readonly deadZone: number;
}

export const CPU_PROFILES = {
  easy: { speed: 36, aimError: 12, reactAt: 0.55, deadZone: 3 },
  normal: { speed: 58, aimError: 6, reactAt: 0.35, deadZone: 2 },
  hard: { speed: 82, aimError: 2, reactAt: 0.1, deadZone: 1 },
} as const satisfies Record<string, CpuProfile>;
