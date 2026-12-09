import type { Rng } from '../../engine/Rng';
import { createBox, overlaps, type Box } from './Box';
import {
  DAY_NIGHT_PERIOD,
  GROUND_Y,
  MAX_PARTICLES,
  MILESTONE_FLASH_MS,
  MILESTONE_POINTS,
  NIGHT_TRANSITION_MS,
  ROCKET,
  RUNNER_X,
  SCORE_PER_PX,
  SPEED,
} from './config';
import { Obstacle } from './Obstacle';
import { Particles } from './Particles';
import { Runner } from './Runner';
import { Spawner } from './Spawner';

export type WorldEvent = 'jump' | 'duck' | 'milestone' | 'rocket' | 'hit';

export interface WorldOptions {
  /** Disables particles and score flashing; the day/night fade is gradual and stays. */
  readonly reducedMotion: boolean;
  /** False for high-contrast themes, which keep a single palette. */
  readonly dayNight: boolean;
}

const POOL_SIZE = 6;

/** The Runner simulation, free of rendering so it can be tested and bot-played headlessly. */
export class RunnerWorld {
  readonly runner = new Runner();
  readonly obstacles: readonly Obstacle[] = Array.from({ length: POOL_SIZE }, () => new Obstacle());
  readonly particles: Particles;
  speed: number = SPEED.base;
  distance = 0;
  /** World pixels scrolled in the last update; the renderer interpolates with it. */
  lastShift = 0;
  timeMs = 0;
  isOver = false;
  /** 0 = day, 1 = night. */
  night = 0;
  flashMs = 0;

  private readonly spawner: Spawner;
  private milestone = 0;
  private readonly runnerBoxes: [Box, Box] = [createBox(), createBox()];
  private readonly obstacleBox = createBox();

  constructor(
    private readonly rng: Rng,
    private options: WorldOptions,
    private readonly onEvent: (event: WorldEvent) => void = () => {},
  ) {
    this.spawner = new Spawner(rng);
    this.particles = new Particles(MAX_PARTICLES, !options.reducedMotion);
  }

  get score(): number {
    return this.distance * SCORE_PER_PX;
  }

  setDayNight(enabled: boolean): void {
    this.options = { ...this.options, dayNight: enabled };
  }

  reset(): void {
    this.runner.reset();
    this.spawner.reset();
    this.particles.reset();
    for (const obstacle of this.obstacles) {
      obstacle.active = false;
    }
    this.speed = SPEED.base;
    this.distance = 0;
    this.lastShift = 0;
    this.timeMs = 0;
    this.isOver = false;
    this.night = 0;
    this.flashMs = 0;
    this.milestone = 0;
  }

  jump(pressed: boolean): void {
    if (!this.isOver && this.runner.setJump(pressed)) {
      this.onEvent('jump');
    }
  }

  duck(pressed: boolean): void {
    if (!this.isOver && this.runner.setDuck(pressed)) {
      this.onEvent('duck');
    }
  }

  update(dtMs: number): void {
    if (this.isOver) {
      return;
    }
    this.timeMs += dtMs;
    this.speed = Math.min(SPEED.max, this.speed + SPEED.acceleration * dtMs);
    const dx = this.speed * dtMs;
    this.lastShift = dx;
    this.distance += dx;
    this.flashMs = Math.max(0, this.flashMs - dtMs);

    const milestone = Math.floor(this.score / MILESTONE_POINTS);
    if (milestone > this.milestone) {
      this.milestone = milestone;
      this.flashMs = this.options.reducedMotion ? 0 : MILESTONE_FLASH_MS;
      this.onEvent('milestone');
    }

    if (this.runner.update(dtMs)) {
      for (let i = 0; i < 4; i++) {
        this.particles.spawn('dust', RUNNER_X + 3 + i * 2, GROUND_Y - 1, -this.rng.range(0.02, 0.08), -this.rng.range(0.03, 0.08), 280);
      }
    }

    this.moveObstacles(dtMs, dx);
    const spawned = this.spawner.update(dx, this.speed, this.score, this.obstacles);
    if (spawned?.kind === 'rocket') {
      this.onEvent('rocket');
    }
    this.particles.update(dtMs);
    this.updateNight(dtMs);

    if (this.collides()) {
      this.isOver = true;
      this.runner.die();
      this.onEvent('hit');
    }
  }

  private moveObstacles(dtMs: number, dx: number): void {
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) {
        continue;
      }
      if (obstacle.kind === 'rocket') {
        obstacle.x -= dx + ROCKET.ownSpeed * dtMs;
        obstacle.exhaustMs += dtMs;
        if (obstacle.exhaustMs >= ROCKET.exhaustEveryMs) {
          obstacle.exhaustMs = 0;
          this.particles.spawn('exhaust', obstacle.x + ROCKET.width, obstacle.top + 3, this.speed * 0.4, this.rng.range(-0.01, 0.01), 260);
        }
      } else {
        obstacle.x -= dx;
      }
      if (obstacle.x + obstacle.width < 0) {
        obstacle.active = false;
      }
    }
  }

  private updateNight(dtMs: number): void {
    const target = this.options.dayNight && Math.floor(this.score / DAY_NIGHT_PERIOD) % 2 === 1 ? 1 : 0;
    const step = dtMs / NIGHT_TRANSITION_MS;
    this.night = target > this.night ? Math.min(target, this.night + step) : Math.max(target, this.night - step);
  }

  private collides(): boolean {
    const count = this.runner.hitboxes(this.runnerBoxes);
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) {
        continue;
      }
      const box = obstacle.hitbox(this.obstacleBox);
      for (let i = 0; i < count; i++) {
        if (overlaps(this.runnerBoxes[i], box)) {
          return true;
        }
      }
    }
    return false;
  }
}
