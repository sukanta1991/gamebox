import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../src/webview/engine/Rng';
import { STEP_MS } from '../../../../src/webview/engine/Loop';
import { parseSprite } from '../../../../src/webview/engine/Sprites';
import { createBox, overlaps, setBox, type Box } from '../../../../src/webview/games/runner/Box';
import {
  DAY_NIGHT_PERIOD,
  PHYSICS,
  ROCKET,
  ROCKET_UNLOCK_SCORE,
  RUNNER,
  RUNNER_X,
  SPAWN,
  SPEED,
  WALL,
} from '../../../../src/webview/games/runner/config';
import { Obstacle } from '../../../../src/webview/games/runner/Obstacle';
import { buildPalettes } from '../../../../src/webview/games/runner/palettes';
import { Runner } from '../../../../src/webview/games/runner/Runner';
import { minGap } from '../../../../src/webview/games/runner/Spawner';
import { SPRITES, wallRows } from '../../../../src/webview/games/runner/sprites';
import { RunnerWorld, type WorldEvent } from '../../../../src/webview/games/runner/World';

const RUNNER_FRONT = RUNNER_X + 10;

function apex(runner: Runner, releaseAfterMs: number): number {
  runner.setJump(true);
  let max = 0;
  for (let t = 0; t < 2000; t += STEP_MS) {
    if (t >= releaseAfterMs) {
      runner.setJump(false);
    }
    runner.update(STEP_MS);
    max = Math.max(max, runner.height);
    if (runner.grounded) {
      break;
    }
  }
  return max;
}

/** Time for a held jump to first reach `height`. */
function timeToReach(height: number): number {
  const v = PHYSICS.jumpVelocity;
  const g = PHYSICS.gravity;
  return (v - Math.sqrt(v * v - 2 * g * height)) / g;
}

/** A bot with perfect timing: jumps walls and low rockets, ducks mid/high rockets. */
function play(seed: number, targetScore: number, reducedMotion = true) {
  const events: WorldEvent[] = [];
  const world = new RunnerWorld(createRng(seed), { reducedMotion, dayNight: true }, (e) => events.push(e));
  const spawned: { kind: string; lane: string; width: number; speed: number; score: number; gapBefore: number }[] = [];
  const seen = new Set<Obstacle>();
  let lastRight = -Infinity;
  let ducking: Obstacle | undefined;

  world.reset();
  while (!world.isOver && world.score < targetScore) {
    lastRight -= world.lastShift;
    for (const o of world.obstacles) {
      if (o.active && !seen.has(o)) {
        seen.add(o);
        spawned.push({ kind: o.kind, lane: o.lane, width: o.width, speed: world.speed, score: world.score, gapBefore: o.x - lastRight });
        lastRight = o.x + o.width;
      }
    }
    for (const o of seen) {
      if (!o.active) {
        seen.delete(o);
      }
    }

    const next = world.obstacles
      .filter((o) => o.active && o.x + o.width > RUNNER_X)
      .sort((a, b) => a.x - b.x)[0];
    const runner = world.runner;

    if (ducking && (!ducking.active || ducking.x + ducking.width < RUNNER_X)) {
      world.duck(false);
      ducking = undefined;
    }
    if (next && !ducking) {
      const relSpeed = world.speed + (next.kind === 'rocket' ? ROCKET.ownSpeed : 0);
      const front = next.x - RUNNER_FRONT;
      if (next.kind === 'rocket' && next.lane !== 'low') {
        if (front < 30 && runner.grounded) {
          world.duck(true);
          ducking = next;
        }
      } else if (runner.grounded && front <= relSpeed * timeToReach(next.bottom + next.height + 1) + 2) {
        world.jump(true);
      }
    }
    if (runner.grounded && runner.state !== 'jump') {
      world.jump(false);
    }
    world.update(STEP_MS);
  }
  return { world, events, spawned };
}

describe('Runner physics', () => {
  it('jumps higher when the key is held', () => {
    const tap = apex(new Runner(), 0);
    const held = apex(new Runner(), Infinity);
    expect(tap).toBeGreaterThanOrEqual(PHYSICS.minJumpHeight);
    expect(held).toBeGreaterThan(tap + 15);
    expect(held).toBeGreaterThan(Math.max(...WALL.heights) + 20);
  });

  it('fast-falls when ducking mid-air', () => {
    const normal = new Runner();
    const fast = new Runner();
    normal.setJump(true);
    fast.setJump(true);
    let normalMs = 0;
    let fastMs = 0;
    for (let i = 0; i < 200 && !(normal.grounded && fast.grounded); i++) {
      if (i === 10) {
        fast.setDuck(true);
      }
      if (!normal.grounded) {
        normal.update(STEP_MS);
        normalMs += STEP_MS;
      }
      if (!fast.grounded) {
        fast.update(STEP_MS);
        fastMs += STEP_MS;
      }
    }
    expect(fastMs).toBeLessThan(normalMs * 0.75);
    expect(fast.state).toBe('duck');
  });

  it('lowers its hitbox when ducking', () => {
    const runner = new Runner();
    const boxes: [Box, Box] = [createBox(), createBox()];
    runner.hitboxes(boxes);
    const standingTop = Math.min(boxes[0].y, boxes[1].y);
    runner.setDuck(true);
    runner.hitboxes(boxes);
    const duckingTop = Math.min(boxes[0].y, boxes[1].y);
    expect(duckingTop - standingTop).toBeGreaterThanOrEqual(RUNNER.standHeight - RUNNER.duckHeight - 1);
  });

  it('cannot double-jump', () => {
    const runner = new Runner();
    expect(runner.setJump(true)).toBe(true);
    runner.update(STEP_MS);
    runner.setJump(false);
    expect(runner.setJump(true)).toBe(false);
  });
});

describe('RunnerWorld', () => {
  it('detects box overlap only when areas intersect', () => {
    const a = setBox(createBox(), 0, 0, 10, 10);
    expect(overlaps(a, setBox(createBox(), 9, 9, 5, 5))).toBe(true);
    expect(overlaps(a, setBox(createBox(), 10, 0, 5, 5))).toBe(false);
    expect(overlaps(a, setBox(createBox(), 0, 10, 5, 5))).toBe(false);
  });

  it('excludes the rocket flame from its hitbox', () => {
    const rocket = new Obstacle().setRocket(100, 'mid');
    const box = rocket.hitbox(createBox());
    expect(box.x + box.w).toBeLessThanOrEqual(rocket.x + ROCKET.width - 4);
    expect(box.y).toBeGreaterThan(rocket.top);
  });
  it('ends the run on the first collision when the player does nothing', () => {
    const events: WorldEvent[] = [];
    const world = new RunnerWorld(createRng(1), { reducedMotion: false, dayNight: true }, (e) => events.push(e));
    world.reset();
    for (let i = 0; i < 60 * 30 && !world.isOver; i++) {
      world.update(STEP_MS);
    }
    expect(world.isOver).toBe(true);
    expect(world.runner.state).toBe('dead');
    expect(events.at(-1)).toBe('hit');
    const score = world.score;
    world.update(STEP_MS);
    expect(world.score).toBe(score);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])('is always clearable: perfect bot survives to 2500 (seed %i)', (seed) => {
    const { world } = play(seed, 2500);
    expect(world.isOver).toBe(false);
    expect(world.score).toBeGreaterThanOrEqual(2500);
  });

  it.each([21, 22, 23])('stays clearable at top speed with 3-wall clusters (seed %i)', (seed) => {
    const { world, spawned } = play(seed, 9000);
    expect(world.isOver).toBe(false);
    expect(world.speed).toBe(SPEED.max);
    expect(spawned.some((s) => s.kind === 'wall' && s.width >= 3 * Math.min(...WALL.widths) + 2 * WALL.clusterGap)).toBe(true);
  });

  it('keeps every gap at least the minimum for the speed it was chosen at', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { spawned } = play(seed, 2500);
      spawned.slice(1).forEach((s, i) => {
        expect(s.gapBefore).toBeGreaterThanOrEqual(minGap(spawned[i].speed) - 1);
      });
    }
  });

  it('phases in rockets, all lanes and clusters with difficulty', () => {
    const { spawned, events } = play(3, 4000);
    const rockets = spawned.filter((s) => s.kind === 'rocket');
    expect(rockets.length).toBeGreaterThan(0);
    expect(Math.min(...rockets.map((r) => r.score))).toBeGreaterThanOrEqual(ROCKET_UNLOCK_SCORE);
    expect(new Set(rockets.map((r) => r.lane))).toEqual(new Set(['low', 'mid', 'high']));
    const clusters = spawned.filter((s) => s.kind === 'wall' && s.width > Math.max(...WALL.widths));
    expect(clusters.length).toBeGreaterThan(0);
    expect(Math.min(...clusters.map((c) => c.speed))).toBeGreaterThanOrEqual(SPAWN.cluster2Speed);
    expect(events.filter((e) => e === 'milestone')).toHaveLength(40);
    expect(events).toContain('rocket');
  });

  it('ramps speed up to the cap', () => {
    const { world } = play(5, 4000);
    expect(world.speed).toBeGreaterThan(SPEED.base);
    expect(world.speed).toBeLessThanOrEqual(SPEED.max);
  });

  it('turns to night every other day/night period and back', () => {
    const { world } = play(2, DAY_NIGHT_PERIOD + 200);
    expect(world.night).toBe(1);
    const later = play(2, DAY_NIGHT_PERIOD * 2 + 200).world;
    expect(later.night).toBe(0);
    const highContrast = new RunnerWorld(createRng(2), { reducedMotion: false, dayNight: false });
    highContrast.reset();
    highContrast.distance = (DAY_NIGHT_PERIOD + 10) / 0.025;
    highContrast.update(STEP_MS);
    expect(highContrast.night).toBe(0);
  });

  it('suppresses particles and score flash under reduced motion', () => {
    const reduced = play(4, 400, true).world;
    expect(reduced.particles.activeCount).toBe(0);
    expect(reduced.flashMs).toBe(0);
    const full = play(4, 400, false);
    expect(full.world.particles.activeCount).toBeGreaterThan(0);
  });
});

describe('Runner sprites and palettes', () => {
  const palettes = (['light', 'dark', 'high-contrast', 'high-contrast-light'] as const).flatMap((kind) => buildPalettes(kind));

  it('parse with every palette', () => {
    const sheets = [
      ...Object.values(SPRITES),
      ...WALL.widths.flatMap((w) => WALL.heights.flatMap((h) => [1, 2, 3].map((n) => wallRows(w, h, n)))),
    ];
    for (const palette of palettes) {
      for (const rows of sheets) {
        expect(() => parseSprite(rows, palette)).not.toThrow();
      }
    }
  });

  it('match the configured dimensions', () => {
    for (const key of ['run1', 'run2', 'jump', 'dead'] as const) {
      expect(SPRITES[key]).toHaveLength(RUNNER.standHeight);
    }
    expect(SPRITES.duck1).toHaveLength(RUNNER.duckHeight);
    expect(SPRITES.rocket1).toHaveLength(ROCKET.height);
    expect(SPRITES.rocket1[0]).toHaveLength(ROCKET.width);
    expect(wallRows(8, 18, 3)[0]).toHaveLength(8 * 3 + WALL.clusterGap * 2);
  });

  it('blend day to night for colour themes only', () => {
    expect(buildPalettes('light').length).toBeGreaterThan(2);
    expect(buildPalettes('high-contrast')).toHaveLength(1);
  });

  it('keep rockets readable over sky, skyline and lit windows by day and night', () => {
    for (const kind of ['light', 'dark'] as const) {
      const steps = buildPalettes(kind);
      const day = steps[0];
      const night = steps[steps.length - 1];
      for (const backdrop of [day.sky, day.skyline]) {
        // By day either the body or its dark outline may carry the shape.
        expect(Math.max(contrast(day.r, backdrop), contrast(day.k, backdrop))).toBeGreaterThanOrEqual(3);
      }
      for (const backdrop of [night.sky, night.skyline, night.lights]) {
        expect(contrast(night.r, backdrop)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

/** WCAG contrast ratio between two `#rrggbb` colours. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
