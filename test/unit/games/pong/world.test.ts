import { describe, expect, it } from 'vitest';
import { sanitizeDetail } from '../../../../src/shared/scoring';
import { createRng } from '../../../../src/webview/engine/Rng';
import { clampPaddleY } from '../../../../src/webview/games/pong/ai';
import {
  BALL_MAX_SPEED,
  BALL_SIZE,
  BALL_SPEED_UP,
  BALL_START_SPEED,
  CPU_X,
  FIELD_BOTTOM,
  FIELD_TOP,
  MATCH_END_MS,
  MAX_BOUNCE_ANGLE,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PLAYER_SPEED,
  PLAYER_X,
  POINT_SCORE,
  POWERUP_DURATION_MS,
  POWERUP_FIRE_SPEED_MULT,
  POWERUP_GROW_HEIGHT,
  POWERUP_SLOW_SPEED_MULT,
  POWERUP_SPAWN_MAX_MS,
  RALLY_BONUS_MIN_HITS,
  RALLY_BONUS_PER_HIT,
  SERVE_DELAY_MS,
  WIDTH,
  WIN_BONUS_PER_LEAD_POINT,
} from '../../../../src/webview/games/pong/config';
import { PONG_DIFFICULTIES, PONG_WIN_SCORES, type PongOptions } from '../../../../src/webview/games/pong/manifest';
import { PongWorld, type PongEvent } from '../../../../src/webview/games/pong/World';

const HALF_BALL = BALL_SIZE / 2;
const HALF_PADDLE = PADDLE_HEIGHT / 2;
const MID_Y = (FIELD_TOP + FIELD_BOTTOM) / 2;
const PLAYER_FACE = PLAYER_X + PADDLE_WIDTH + HALF_BALL;

function createWorld(options: Partial<PongOptions> = {}, reducedMotion = true, seed = 1) {
  const events: PongEvent[] = [];
  const world = new PongWorld(createRng(seed), { reducedMotion }, (event) => events.push(event));
  world.configure({ difficulty: 'normal', winScore: 7, themeMode: 'auto', ...options });
  world.reset();
  return { world, events };
}

/** Skips the serve pause and puts the ball in flight at an exact position and velocity. */
function fly(world: PongWorld, x: number, y: number, vx: number, vy: number): void {
  world.serveMs = 0;
  world.ballX = x;
  world.ballY = y;
  world.ballVx = vx;
  world.ballVy = vy;
}

function run(world: PongWorld, ms: number, stepMs = 16): void {
  for (let elapsed = 0; elapsed < ms; elapsed += stepMs) {
    world.update(stepMs);
  }
}

/** Parks the defending paddle at the top and rolls the ball past it along the bottom wall. */
function scorePoint(world: PongWorld, side: 'player' | 'cpu'): void {
  world.setInput(false, false);
  world.playerY = clampPaddleY(0);
  world.cpuY = clampPaddleY(0);
  if (side === 'player') {
    fly(world, CPU_X - 10, FIELD_BOTTOM - HALF_BALL, 100, 0);
  } else {
    fly(world, PLAYER_X + 10, FIELD_BOTTOM - HALF_BALL, -100, 0);
  }
  const before = world.playerScore + world.cpuScore;
  for (let i = 0; i < 100 && world.playerScore + world.cpuScore === before; i++) {
    world.update(16);
  }
}

describe('PongWorld', () => {
  it('starts a match at 0-0 with the ball resting in the centre', () => {
    const { world } = createWorld();
    expect(world.playerScore).toBe(0);
    expect(world.cpuScore).toBe(0);
    expect(world.score).toBe(0);
    expect(world.isOver).toBe(false);
    expect(world.serveMs).toBe(SERVE_DELAY_MS);
    expect(world.ballX).toBe(WIDTH / 2);
    expect(world.ballVx).toBe(0);
  });

  it('serves after a pause, within 30 degrees of horizontal', () => {
    const { world } = createWorld();
    world.update(SERVE_DELAY_MS - 16);
    expect(world.ballVx).toBe(0);
    run(world, 64);
    expect(Math.hypot(world.ballVx, world.ballVy)).toBeCloseTo(BALL_START_SPEED, 5);
    expect(Math.abs(world.ballVy / world.ballVx)).toBeLessThanOrEqual(Math.tan(Math.PI / 6) + 1e-9);
  });

  it('plays reproducibly for a seed', () => {
    const a = createWorld({}, true, 5).world;
    const b = createWorld({}, true, 5).world;
    run(a, 1500);
    run(b, 1500);
    expect([a.ballX, a.ballY, a.cpuY]).toEqual([b.ballX, b.ballY, b.cpuY]);
  });

  describe('player paddle', () => {
    it('moves with input at the paddle speed and stops when released', () => {
      const { world } = createWorld();
      world.setInput(true, false);
      world.update(100);
      expect(world.playerY).toBeCloseTo(MID_Y - PLAYER_SPEED * 0.1, 5);
      world.setInput(false, true);
      world.update(200);
      expect(world.playerY).toBeCloseTo(MID_Y + PLAYER_SPEED * 0.1, 5);
      world.setInput(false, false);
      const y = world.playerY;
      world.update(100);
      expect(world.playerY).toBe(y);
    });

    it('cancels out when both directions are held', () => {
      const { world } = createWorld();
      world.setInput(true, true);
      world.update(100);
      expect(world.playerY).toBe(MID_Y);
    });

    it('stays inside the court', () => {
      const { world } = createWorld();
      world.setInput(true, false);
      run(world, 2000);
      expect(world.playerY).toBe(FIELD_TOP + HALF_PADDLE);
      world.setInput(false, true);
      run(world, 4000);
      expect(world.playerY).toBe(FIELD_BOTTOM - HALF_PADDLE);
    });

    it('can move during the serve pause', () => {
      const { world } = createWorld();
      world.setInput(true, false);
      world.update(64);
      expect(world.playerY).toBeLessThan(MID_Y);
    });
  });

  describe('walls', () => {
    it('bounces off the top wall', () => {
      const { world, events } = createWorld();
      fly(world, WIDTH / 2, FIELD_TOP + HALF_BALL + 0.5, 0, -100);
      world.update(16);
      expect(world.ballVy).toBeGreaterThan(0);
      expect(world.ballY).toBeGreaterThanOrEqual(FIELD_TOP + HALF_BALL);
      expect(events).toEqual(['wall']);
    });

    it('bounces off the bottom wall', () => {
      const { world, events } = createWorld();
      fly(world, WIDTH / 2, FIELD_BOTTOM - HALF_BALL - 0.5, 0, 100);
      world.update(16);
      expect(world.ballVy).toBeLessThan(0);
      expect(world.ballY).toBeLessThanOrEqual(FIELD_BOTTOM - HALF_BALL);
      expect(events).toEqual(['wall']);
    });

    it('keeps the horizontal velocity on a wall bounce', () => {
      const { world } = createWorld();
      fly(world, WIDTH / 2, FIELD_TOP + HALF_BALL, 50, -60);
      world.update(16);
      expect(world.ballVx).toBe(50);
      expect(world.ballVy).toBe(60);
    });
  });

  describe('paddles', () => {
    it('returns the ball from the player paddle', () => {
      const { world, events } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE + 1, MID_Y, -100, 0);
      world.update(16);
      expect(world.ballVx).toBeGreaterThan(0);
      expect(world.ballX).toBeGreaterThanOrEqual(PLAYER_FACE);
      expect(events).toEqual(['paddle']);
    });

    it('returns the ball from the CPU paddle', () => {
      const { world, events } = createWorld();
      world.cpuY = MID_Y;
      fly(world, CPU_X - HALF_BALL - 1, MID_Y, 100, 0);
      world.update(16);
      expect(world.ballVx).toBeLessThan(0);
      expect(events).toEqual(['paddle']);
    });

    it('sends a centre hit straight back', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(world.ballVy).toBeCloseTo(0, 5);
    });

    it('sends the ball up or down depending on where it hits', () => {
      const high = createWorld().world;
      high.playerY = MID_Y;
      fly(high, PLAYER_FACE, MID_Y - 5, -100, 0);
      high.update(8);
      const low = createWorld().world;
      low.playerY = MID_Y;
      fly(low, PLAYER_FACE, MID_Y + 5, -100, 0);
      low.update(8);
      expect(high.ballVy).toBeLessThan(0);
      expect(low.ballVy).toBeGreaterThan(0);
      expect(high.ballVy).toBeCloseTo(-low.ballVy, 5);
    });

    it('leaves steeper the closer to the paddle edge it lands', () => {
      const slopes = [0, 3, 6, 9].map((offset) => {
        const { world } = createWorld();
        world.playerY = MID_Y;
        fly(world, PLAYER_FACE, MID_Y + offset, -100, 0);
        world.update(8);
        return Math.abs(world.ballVy / world.ballVx);
      });
      expect([...slopes].sort((a, b) => a - b)).toEqual(slopes);
      expect(new Set(slopes).size).toBe(slopes.length);
    });

    it('never leaves steeper than the maximum bounce angle', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y + HALF_PADDLE + HALF_BALL, -100, 0);
      world.update(8);
      expect(Math.atan2(Math.abs(world.ballVy), Math.abs(world.ballVx))).toBeCloseTo(MAX_BOUNCE_ANGLE, 5);
    });

    it('misses a ball that arrives clear of the paddle', () => {
      const { world } = createWorld();
      world.playerY = FIELD_BOTTOM - HALF_PADDLE;
      fly(world, PLAYER_X + 6, FIELD_TOP + 4, -100, 0);
      run(world, 200);
      expect(world.cpuScore).toBe(1);
    });

    it('speeds the ball up on every hit', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.cpuY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(world.ballSpeed).toBe(BALL_START_SPEED + BALL_SPEED_UP);
      expect(Math.hypot(world.ballVx, world.ballVy)).toBeCloseTo(BALL_START_SPEED + BALL_SPEED_UP, 5);
      fly(world, CPU_X - HALF_BALL, MID_Y, 100, 0);
      world.update(8);
      expect(world.ballSpeed).toBe(BALL_START_SPEED + 2 * BALL_SPEED_UP);
    });

    it('caps the ball speed', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.ballSpeed = BALL_MAX_SPEED - 1;
      fly(world, PLAYER_FACE, MID_Y + 4, -100, 0);
      world.update(8);
      expect(world.ballSpeed).toBe(BALL_MAX_SPEED);
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(world.ballSpeed).toBe(BALL_MAX_SPEED);
      expect(Math.hypot(world.ballVx, world.ballVy)).toBeCloseTo(BALL_MAX_SPEED, 5);
    });

    it('does not tunnel through a paddle at maximum speed, even on a long frame', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.ballSpeed = BALL_MAX_SPEED;
      fly(world, PLAYER_X + 12, MID_Y, -BALL_MAX_SPEED, 0);
      world.update(100);
      expect(world.cpuScore).toBe(0);
      expect(world.ballVx).toBeGreaterThan(0);
    });

    it('resets the ball speed for each serve', () => {
      const { world } = createWorld();
      world.ballSpeed = BALL_MAX_SPEED;
      scorePoint(world, 'player');
      expect(world.ballSpeed).toBe(BALL_START_SPEED);
    });
  });

  describe('scoring', () => {
    it('awards the player a point when the CPU misses', () => {
      const { world, events } = createWorld();
      scorePoint(world, 'player');
      expect(world.playerScore).toBe(1);
      expect(world.cpuScore).toBe(0);
      expect(events).toEqual(['score']);
      expect(world.score).toBe(POINT_SCORE);
    });

    it('awards the CPU a point when the player misses', () => {
      const { world, events } = createWorld();
      scorePoint(world, 'cpu');
      expect(world.cpuScore).toBe(1);
      expect(world.playerScore).toBe(0);
      expect(events).toEqual(['miss']);
      expect(world.score).toBe(0);
    });

    it('re-serves from the centre toward the side that conceded', () => {
      const { world } = createWorld();
      scorePoint(world, 'player');
      expect(world.serveMs).toBe(SERVE_DELAY_MS);
      expect([world.ballX, world.ballVx]).toEqual([WIDTH / 2, 0]);
      run(world, SERVE_DELAY_MS + 32);
      expect(world.ballVx).toBeGreaterThan(0);

      scorePoint(world, 'cpu');
      run(world, SERVE_DELAY_MS + 32);
      expect(world.ballVx).toBeLessThan(0);
    });

    it('flashes the score on a player point unless motion is reduced', () => {
      const animated = createWorld({}, false).world;
      scorePoint(animated, 'player');
      expect(animated.flashMs).toBeGreaterThan(0);
      const reduced = createWorld({}, true).world;
      scorePoint(reduced, 'player');
      expect(reduced.flashMs).toBe(0);
    });
  });

  describe('match end', () => {
    it.each(PONG_WIN_SCORES)('is won by the player on reaching %i points', (target) => {
      const { world, events } = createWorld({ winScore: target });
      for (let i = 0; i < target - 1; i++) {
        scorePoint(world, 'player');
      }
      expect(world.ending).toBe(false);
      scorePoint(world, 'player');
      expect(world.ending).toBe(true);
      expect(world.won).toBe(true);
      expect(world.playerScore).toBe(target);
      expect(events.at(-1)).toBe('win');
      expect(world.isOver).toBe(false);
      run(world, MATCH_END_MS + 32);
      expect(world.isOver).toBe(true);
    });

    it.each(PONG_WIN_SCORES)('is lost when the CPU reaches %i points', (target) => {
      const { world, events } = createWorld({ winScore: target });
      for (let i = 0; i < target; i++) {
        scorePoint(world, 'cpu');
      }
      expect(world.ending).toBe(true);
      expect(world.won).toBe(false);
      expect(events.at(-1)).toBe('lose');
      run(world, MATCH_END_MS + 32);
      expect(world.isOver).toBe(true);
    });

    it('scores 100 per player point plus a bonus per point of lead on a win', () => {
      const { world } = createWorld({ winScore: 5 });
      scorePoint(world, 'cpu');
      scorePoint(world, 'cpu');
      for (let i = 0; i < 5; i++) {
        scorePoint(world, 'player');
      }
      expect(world.won).toBe(true);
      expect(world.score).toBe(5 * POINT_SCORE + (5 - 2) * WIN_BONUS_PER_LEAD_POINT);
    });

    it('scores only the points won on a loss', () => {
      const { world } = createWorld({ winScore: 5 });
      scorePoint(world, 'player');
      scorePoint(world, 'player');
      for (let i = 0; i < 5; i++) {
        scorePoint(world, 'cpu');
      }
      expect(world.won).toBe(false);
      expect(world.score).toBe(2 * POINT_SCORE);
    });

    it('ranks a win above a loss on the same number of player points', () => {
      const win = createWorld({ winScore: 5 }).world;
      for (let i = 0; i < 5; i++) {
        scorePoint(win, 'player');
      }
      const loss = createWorld({ winScore: 5 }).world;
      for (let i = 0; i < 4; i++) {
        scorePoint(loss, 'player');
      }
      for (let i = 0; i < 5; i++) {
        scorePoint(loss, 'cpu');
      }
      expect(win.score).toBeGreaterThan(loss.score);
    });

    it('freezes the ball and ignores further updates once over', () => {
      const { world } = createWorld({ winScore: 5 });
      for (let i = 0; i < 5; i++) {
        scorePoint(world, 'player');
      }
      expect(world.ballVisible).toBe(false);
      expect([world.ballVx, world.ballVy]).toEqual([0, 0]);
      run(world, MATCH_END_MS + 32);
      const score = world.score;
      run(world, 2000);
      expect(world.score).toBe(score);
      expect(world.playerScore).toBe(5);
    });
  });

  describe('options', () => {
    it('applies options from the next reset, not mid-run', () => {
      const { world } = createWorld();
      world.configure({ difficulty: 'hard', winScore: 11, themeMode: 'auto' });
      expect(world.winScore).toBe(7);
      expect(world.difficulty).toBe('normal');
      world.reset();
      expect(world.winScore).toBe(11);
      expect(world.difficulty).toBe('hard');
    });

    it.each(PONG_DIFFICULTIES.flatMap((d) => PONG_WIN_SCORES.map((w) => [d, w] as const)))(
      'produces a valid score detail for %s to %i',
      (difficulty, winScore) => {
        const { world } = createWorld({ difficulty, winScore });
        expect(sanitizeDetail(world.scoreDetail)).toBe(world.scoreDetail);
      },
    );

    it('labels the detail with difficulty and target', () => {
      expect(createWorld({ difficulty: 'hard', winScore: 11 }).world.scoreDetail).toBe('Hard to 11');
    });

    it('resets scores and positions for a new match', () => {
      const { world } = createWorld();
      scorePoint(world, 'player');
      world.setInput(true, false);
      world.update(100);
      world.reset();
      expect([world.playerScore, world.cpuScore, world.playerY, world.cpuY]).toEqual([0, 0, MID_Y, MID_Y]);
      world.update(100);
      expect(world.playerY).toBe(MID_Y);
    });
  });

  it('keeps the ball inside the court and under the speed cap over seeded bot matches', () => {
    for (const seed of [1, 2, 3]) {
      const { world } = createWorld({ difficulty: 'hard', winScore: 11 }, true, seed);
      for (let i = 0; i < 10_000 && !world.isOver; i++) {
        world.setInput(world.ballY < world.playerY - 2, world.ballY > world.playerY + 2);
        world.update(1000 / 60);
        expect(world.ballY).toBeGreaterThanOrEqual(FIELD_TOP);
        expect(world.ballY).toBeLessThanOrEqual(FIELD_BOTTOM);
        expect(world.ballSpeed).toBeLessThanOrEqual(BALL_MAX_SPEED);
      }
    }
  });

  describe('rally streaks', () => {
    it('counts consecutive paddle hits and resets them on the next point', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.cpuY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(world.rallyHits).toBe(1);
      fly(world, CPU_X - HALF_BALL, MID_Y, 100, 0);
      world.update(8);
      expect(world.rallyHits).toBe(2);

      scorePoint(world, 'cpu');
      expect(world.rallyHits).toBe(0);
    });

    it('awards a score bonus for rallies longer than the minimum, nothing for short ones', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.cpuY = MID_Y;
      for (let i = 0; i < RALLY_BONUS_MIN_HITS + 2; i++) {
        fly(world, PLAYER_FACE, MID_Y, -100, 0);
        world.update(8);
        fly(world, CPU_X - HALF_BALL, MID_Y, 100, 0);
        world.update(8);
      }
      const hitsBeforePoint = world.rallyHits;
      fly(world, CPU_X - 10, FIELD_BOTTOM - HALF_BALL, 100, 0);
      run(world, 200);
      expect(world.playerScore).toBe(1);
      expect(world.score).toBe(POINT_SCORE + (hitsBeforePoint - RALLY_BONUS_MIN_HITS) * RALLY_BONUS_PER_HIT);

      const { world: shortRally } = createWorld();
      scorePoint(shortRally, 'player');
      expect(shortRally.score).toBe(POINT_SCORE);
    });
  });

  describe('paddle spin', () => {
    it('adds spin in the direction the paddle is moving', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.setInput(false, true);
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(world.ballVy).toBeGreaterThan(0);
      expect(Math.hypot(world.ballVx, world.ballVy)).toBeCloseTo(BALL_START_SPEED + BALL_SPEED_UP, 5);

      const { world: upward } = createWorld();
      upward.playerY = MID_Y;
      upward.setInput(true, false);
      fly(upward, PLAYER_FACE, MID_Y, -100, 0);
      upward.update(8);
      expect(upward.ballVy).toBeLessThan(0);
    });

    it('still clamps the bounce angle when spin pushes it further', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      world.setInput(false, true);
      fly(world, PLAYER_FACE, MID_Y + HALF_PADDLE + HALF_BALL, -100, 0);
      world.update(8);
      expect(Math.atan2(Math.abs(world.ballVy), Math.abs(world.ballVx))).toBeCloseTo(MAX_BOUNCE_ANGLE, 5);
    });
  });

  describe('power-ups', () => {
    it('spawns one after its scheduled delay', () => {
      const { world } = createWorld();
      fly(world, PLAYER_X + 5, FIELD_TOP + 1, 0, 0);
      expect(world.powerup).toBeUndefined();
      run(world, POWERUP_SPAWN_MAX_MS + 50);
      expect(world.powerup).toBeDefined();
    });

    it('is collected on overlap with the ball and applies its effect to the last hitter', () => {
      const { world, events } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);
      expect(events).toContain('paddle');

      fly(world, PLAYER_X + 5, FIELD_TOP + 1, 0, 0);
      run(world, POWERUP_SPAWN_MAX_MS + 50);
      const item = world.powerup;
      expect(item).toBeDefined();

      fly(world, item!.x, item!.y, 10, 0);
      world.update(16);
      expect(world.powerup).toBeUndefined();
      expect(events).toContain('powerup');

      const effect = world.activeEffects.find((e) => e.type === item!.type);
      expect(effect).toBeDefined();
      if (item!.type === 'grow') {
        expect(effect!.side).toBe(1);
        expect(world.playerPaddleHeight).toBe(POWERUP_GROW_HEIGHT);
      } else if (item!.type === 'slow') {
        expect(world.ballSpeedMultiplier).toBe(POWERUP_SLOW_SPEED_MULT);
      } else {
        expect(world.ballSpeedMultiplier).toBe(POWERUP_FIRE_SPEED_MULT);
      }
    });

    it('expires an active effect after its duration', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);

      fly(world, PLAYER_X + 5, FIELD_TOP + 1, 0, 0);
      run(world, POWERUP_SPAWN_MAX_MS + 50);
      const item = world.powerup!;
      fly(world, item.x, item.y, 0, 0);
      world.update(16);
      expect(world.activeEffects.length).toBeGreaterThan(0);

      fly(world, PLAYER_X + 5, FIELD_TOP + 1, 0, 0);
      run(world, POWERUP_DURATION_MS + 50);
      expect(world.activeEffects.length).toBe(0);
      expect(world.playerPaddleHeight).toBe(PADDLE_HEIGHT);
      expect(world.ballSpeedMultiplier).toBe(1);
    });

    it('clears the pending power-up and any active effects on the next point', () => {
      const { world } = createWorld();
      world.playerY = MID_Y;
      fly(world, PLAYER_FACE, MID_Y, -100, 0);
      world.update(8);

      fly(world, PLAYER_X + 5, FIELD_TOP + 1, 0, 0);
      run(world, POWERUP_SPAWN_MAX_MS + 50);
      const item = world.powerup!;
      fly(world, item.x, item.y, 0, 0);
      world.update(16);
      expect(world.activeEffects.length).toBeGreaterThan(0);

      scorePoint(world, 'player');
      expect(world.powerup).toBeUndefined();
      expect(world.activeEffects.length).toBe(0);
    });

    it('lets a grown paddle catch a ball a normal-height paddle would miss', () => {
      const { world } = createWorld();
      (world as unknown as { growSide: number }).growSide = 1;
      (world as unknown as { growMs: number }).growMs = 5000;
      world.playerY = MID_Y;
      const offsetY = MID_Y + HALF_PADDLE + HALF_BALL + 2;
      fly(world, PLAYER_FACE, offsetY, -100, 0);
      world.update(8);
      expect(world.ballVx).toBeGreaterThan(0);
    });
  });
});
