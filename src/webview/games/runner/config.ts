/** All The Runner tunables. Units: logical pixels and milliseconds. */

export const WORLD_WIDTH = 600;
export const WORLD_HEIGHT = 150;
export const GROUND_Y = 132;
export const RUNNER_X = 40;

export const PHYSICS = {
  gravity: 0.0022,
  jumpVelocity: 0.55,
  /** Upward speed a jump is cut to when the key is released early. */
  releaseVelocity: 0.22,
  /** Height a jump always reaches, so a tap still clears small walls. */
  minJumpHeight: 30,
  fastFallGravityScale: 3.2,
} as const;

/** Time in the air for a full (held) jump. */
export const FULL_AIRTIME_MS = (2 * PHYSICS.jumpVelocity) / PHYSICS.gravity;

export const SPEED = {
  base: 0.36,
  /** px/ms gained per ms; reaches `max` after roughly two minutes. */
  acceleration: 0.0000036,
  max: 0.78,
} as const;

export const SCORE_PER_PX = 0.025;
export const MILESTONE_POINTS = 100;
export const MILESTONE_FLASH_MS = 600;

export const ROCKET_UNLOCK_SCORE = 300;
export const DAY_NIGHT_PERIOD = 700;
export const NIGHT_TRANSITION_MS = 1500;
export const NIGHT_STEPS = 8;

export const SPAWN = {
  /** Distance before the first obstacle reaches the right edge. */
  firstGap: 500,
  /** Clear ground needed after landing before the next take-off. */
  safetyMargin: 50,
  /** Random extra gap as a fraction of the minimum gap. */
  extraGap: 0.9,
  rocketChance: 0.3,
  rocketChanceMax: 0.45,
  tallWallScore: 150,
  cluster2Speed: 0.48,
  cluster3Speed: 0.6,
} as const;

export const WALL = {
  widths: [8, 12, 16],
  heights: [18, 26, 34],
  clusterGap: 2,
} as const;

export type RocketLane = 'low' | 'mid' | 'high';

export const ROCKET = {
  width: 20,
  height: 7,
  /** Rocket bottom above the ground: low must be jumped, mid jumped or ducked, high only hits a jumping runner. */
  lanes: { low: 2, mid: 14, high: 26 } satisfies Record<RocketLane, number>,
  /** Extra leftward speed on top of the ground speed. */
  ownSpeed: 0.06,
  exhaustEveryMs: 45,
} as const;

export const RUNNER = {
  standHeight: 20,
  duckHeight: 12,
  frameMs: 110,
} as const;

export const MAX_PARTICLES = 48;
