import type { Rng } from '../../engine/Rng';
import { FULL_AIRTIME_MS, ROCKET, ROCKET_UNLOCK_SCORE, SPAWN, SPEED, WALL, WORLD_WIDTH, type RocketLane } from './config';
import type { Obstacle } from './Obstacle';

const LANES: readonly RocketLane[] = ['low', 'mid', 'high'];

/** Minimum clear ground between two obstacles at `speed`: a full jump plus a safety margin. */
export function minGap(speed: number): number {
  return speed * FULL_AIRTIME_MS + SPAWN.safetyMargin;
}

/** Spawns obstacles at the right edge with gaps that are always clearable at the current speed. */
export class Spawner {
  private remaining: number = SPAWN.firstGap;
  private nextIsRocket = false;

  constructor(private readonly rng: Rng) {}

  reset(): void {
    this.remaining = SPAWN.firstGap;
    this.nextIsRocket = false;
  }

  /** Advances by `dx` world pixels; returns the obstacle spawned this step, if any. */
  update(dx: number, speed: number, score: number, pool: readonly Obstacle[]): Obstacle | undefined {
    this.remaining -= dx;
    if (this.remaining > 0) {
      return undefined;
    }
    const obstacle = pool.find((candidate) => !candidate.active);
    if (!obstacle) {
      return undefined;
    }
    const x = WORLD_WIDTH + this.remaining;
    if (this.nextIsRocket) {
      obstacle.setRocket(x, this.rng.pick(LANES));
    } else {
      obstacle.setWall(x, this.rng.pick(WALL.widths), this.pickWallHeight(score), this.pickClusterSize(speed), WALL.clusterGap);
    }

    this.nextIsRocket = score >= ROCKET_UNLOCK_SCORE && this.rng.chance(this.rocketChance(speed));
    // A faster rocket closes the gap behind the previous obstacle while it crosses the screen.
    const catchUp = this.nextIsRocket ? (ROCKET.ownSpeed * (WORLD_WIDTH + ROCKET.width)) / speed : 0;
    this.remaining += obstacle.width + minGap(speed) * this.rng.range(1, 1 + SPAWN.extraGap) + catchUp;
    return obstacle;
  }

  private pickWallHeight(score: number): number {
    const heights = WALL.heights;
    return score < SPAWN.tallWallScore ? this.rng.pick(heights.slice(0, 2)) : this.rng.pick(heights);
  }

  private pickClusterSize(speed: number): number {
    if (speed >= SPAWN.cluster3Speed) {
      return this.rng.int(1, 3);
    }
    return speed >= SPAWN.cluster2Speed ? this.rng.int(1, 2) : 1;
  }

  private rocketChance(speed: number): number {
    const progress = (speed - SPEED.base) / (SPEED.max - SPEED.base);
    return SPAWN.rocketChance + (SPAWN.rocketChanceMax - SPAWN.rocketChance) * progress;
  }
}
