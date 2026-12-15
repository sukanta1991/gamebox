import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../src/webview/engine/Rng';
import { clampPaddleY, cpuTargetY, MAX_PADDLE_Y, MIN_PADDLE_Y, stepCpu } from '../../../../src/webview/games/pong/ai';
import { CPU_PROFILES, FIELD_BOTTOM, FIELD_TOP, WIDTH } from '../../../../src/webview/games/pong/config';
import { PONG_DIFFICULTIES, type PongDifficulty } from '../../../../src/webview/games/pong/manifest';
import { PongWorld } from '../../../../src/webview/games/pong/World';

const MID_Y = (FIELD_TOP + FIELD_BOTTOM) / 2;

describe('cpuTargetY', () => {
  it.each(PONG_DIFFICULTIES)('%s idles at the centre while the ball moves away', (difficulty) => {
    expect(cpuTargetY(CPU_PROFILES[difficulty], WIDTH - 5, 20, -80, 0)).toBe(MID_Y);
    expect(cpuTargetY(CPU_PROFILES[difficulty], WIDTH - 5, 20, 0, 0)).toBe(MID_Y);
  });

  it('ignores the ball until it passes the reaction line', () => {
    const easy = CPU_PROFILES.easy;
    expect(cpuTargetY(easy, WIDTH * easy.reactAt - 1, 20, 80, 0)).toBe(MID_Y);
    expect(cpuTargetY(easy, WIDTH * easy.reactAt + 1, 20, 80, 0)).toBe(20);
  });

  it('reacts later on easy than on hard', () => {
    expect(CPU_PROFILES.easy.reactAt).toBeGreaterThan(CPU_PROFILES.normal.reactAt);
    expect(CPU_PROFILES.normal.reactAt).toBeGreaterThan(CPU_PROFILES.hard.reactAt);
  });

  it('aims at the ball height plus the aim error', () => {
    expect(cpuTargetY(CPU_PROFILES.hard, WIDTH - 20, 30, 80, 2.5)).toBe(32.5);
  });
});

describe('stepCpu', () => {
  it.each(PONG_DIFFICULTIES)('%s never exceeds its speed', (difficulty) => {
    const profile = CPU_PROFILES[difficulty];
    const next = stepCpu(profile, MIN_PADDLE_Y, MAX_PADDLE_Y, 100);
    expect(next - MIN_PADDLE_Y).toBeCloseTo((profile.speed * 100) / 1000, 5);
    const back = stepCpu(profile, MAX_PADDLE_Y, MIN_PADDLE_Y, 100);
    expect(MAX_PADDLE_Y - back).toBeCloseTo((profile.speed * 100) / 1000, 5);
  });

  it('gets faster with difficulty', () => {
    expect(CPU_PROFILES.easy.speed).toBeLessThan(CPU_PROFILES.normal.speed);
    expect(CPU_PROFILES.normal.speed).toBeLessThan(CPU_PROFILES.hard.speed);
    expect(CPU_PROFILES.easy.aimError).toBeGreaterThan(CPU_PROFILES.normal.aimError);
    expect(CPU_PROFILES.normal.aimError).toBeGreaterThan(CPU_PROFILES.hard.aimError);
  });

  it('does not overshoot the target', () => {
    expect(stepCpu(CPU_PROFILES.hard, 30, 31.5, 1000)).toBe(31.5);
  });

  it('holds still inside the dead zone', () => {
    const profile = CPU_PROFILES.normal;
    expect(stepCpu(profile, 30, 30 + profile.deadZone, 100)).toBe(30);
  });

  it('stays inside the court', () => {
    expect(stepCpu(CPU_PROFILES.hard, MAX_PADDLE_Y - 0.1, 500, 1000)).toBe(MAX_PADDLE_Y);
    expect(clampPaddleY(-50)).toBe(MIN_PADDLE_Y);
    expect(clampPaddleY(500)).toBe(MAX_PADDLE_Y);
  });
});

/** The player's paddle tracks the ball exactly (within its own speed); counts the CPU's concessions. */
function cpuConcessions(difficulty: PongDifficulty, seed: number): { player: number; cpu: number } {
  const world = new PongWorld(createRng(seed), { reducedMotion: true });
  world.configure({ difficulty, winScore: 11, themeMode: 'auto' });
  world.reset();
  for (let i = 0; i < 60_000 && !world.isOver; i++) {
    world.setInput(world.ballY < world.playerY - 1, world.ballY > world.playerY + 1);
    world.update(1000 / 60);
  }
  return { player: world.playerScore, cpu: world.cpuScore };
}

describe('CPU opponent over whole matches', () => {
  const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  const matches = Object.fromEntries(
    PONG_DIFFICULTIES.map((difficulty) => [difficulty, seeds.map((seed) => cpuConcessions(difficulty, seed))]),
  ) as Record<PongDifficulty, { player: number; cpu: number }[]>;
  const totals = Object.fromEntries(
    PONG_DIFFICULTIES.map((difficulty) => [difficulty, matches[difficulty].reduce((sum, { player }) => sum + player, 0)]),
  ) as Record<PongDifficulty, number>;
  // Points the CPU actually returns successfully; a cleaner signal than `totals` once the player
  // is winning almost every match outright (its score saturates at `winScore`).
  const cpuReturns = Object.fromEntries(
    PONG_DIFFICULTIES.map((difficulty) => [difficulty, matches[difficulty].reduce((sum, { cpu }) => sum + cpu, 0)]),
  ) as Record<PongDifficulty, number>;

  it('is beatable on every difficulty', () => {
    for (const difficulty of PONG_DIFFICULTIES) {
      expect(totals[difficulty], difficulty).toBeGreaterThan(0);
    }
  });

  it('misses more often the easier it is', () => {
    expect(cpuReturns.easy).toBeLessThan(cpuReturns.normal);
    expect(cpuReturns.normal).toBeLessThan(cpuReturns.hard);
  });

  it('can still return some balls even on easy', () => {
    expect(cpuReturns.easy).toBeGreaterThan(0);
  });
});
