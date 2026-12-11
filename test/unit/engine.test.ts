import { describe, expect, it } from 'vitest';
import { computeFit } from '../../src/webview/engine/Canvas';
import { formatKey, Input, type KeyEventLike } from '../../src/webview/engine/Input';
import { Loop, STEP_MS, type FrameScheduler } from '../../src/webview/engine/Loop';
import { createRng } from '../../src/webview/engine/Rng';
import { lerpColor, parseSprite } from '../../src/webview/engine/Sprites';

describe('createRng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    const c = createRng(43);
    const seqA = Array.from({ length: 5 }, () => a.next());
    expect(Array.from({ length: 5 }, () => b.next())).toEqual(seqA);
    expect(Array.from({ length: 5 }, () => c.next())).not.toEqual(seqA);
  });

  it('stays within requested bounds', () => {
    const rng = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const n = rng.next();
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
      const int = rng.int(3, 5);
      expect([3, 4, 5]).toContain(int);
      const r = rng.range(-2, 2);
      expect(r).toBeGreaterThanOrEqual(-2);
      expect(r).toBeLessThan(2);
      expect(['a', 'b']).toContain(rng.pick(['a', 'b']));
    }
  });
});

class ManualScheduler implements FrameScheduler {
  private pending = new Map<number, (time: number) => void>();
  private nextHandle = 1;

  request(callback: (time: number) => void): number {
    const handle = this.nextHandle++;
    this.pending.set(handle, callback);
    return handle;
  }

  cancel(handle: number): void {
    this.pending.delete(handle);
  }

  get scheduled(): number {
    return this.pending.size;
  }

  tick(time: number): void {
    const callbacks = [...this.pending.values()];
    this.pending.clear();
    callbacks.forEach((callback) => callback(time));
  }
}

describe('Loop', () => {
  function setup(onUpdate: (loop: Loop) => void = () => {}) {
    const scheduler = new ManualScheduler();
    const updates: number[] = [];
    const alphas: number[] = [];
    const loop: Loop = new Loop(
      {
        update: (dt) => {
          updates.push(dt);
          onUpdate(loop);
        },
        render: (alpha) => alphas.push(alpha),
      },
      scheduler,
    );
    return { scheduler, loop, updates, alphas };
  }

  it('runs fixed steps for elapsed time and carries the remainder', () => {
    const { scheduler, loop, updates, alphas } = setup();
    loop.start();
    scheduler.tick(1000);
    expect(updates).toHaveLength(0);
    scheduler.tick(1000 + STEP_MS * 2.5);
    expect(updates).toEqual([STEP_MS, STEP_MS]);
    expect(alphas.at(-1)).toBeCloseTo(0.5);
    scheduler.tick(1000 + STEP_MS * 3.01);
    expect(updates).toHaveLength(3);
  });

  it('clamps long gaps instead of fast-forwarding', () => {
    const { scheduler, loop, updates } = setup();
    loop.start();
    scheduler.tick(0);
    scheduler.tick(10_000);
    expect(updates.length).toBeGreaterThanOrEqual(14);
    expect(updates.length).toBeLessThanOrEqual(15);
  });

  it('schedules nothing while stopped', () => {
    const { scheduler, loop } = setup();
    loop.start();
    expect(scheduler.scheduled).toBe(1);
    loop.stop();
    expect(scheduler.scheduled).toBe(0);
    expect(loop.running).toBe(false);
  });

  it('stops mid-frame when an update stops it, still rendering the final state', () => {
    const { scheduler, loop, updates, alphas } = setup((l) => l.stop());
    loop.start();
    scheduler.tick(0);
    scheduler.tick(STEP_MS * 5);
    expect(updates).toHaveLength(1);
    expect(alphas).toHaveLength(2);
    expect(scheduler.scheduled).toBe(0);
  });
});

describe('Input', () => {
  const key = (code: string, repeat = false): KeyEventLike & { prevented: boolean } => {
    const event = {
      code,
      repeat,
      prevented: false,
      preventDefault() {
        event.prevented = true;
      },
    };
    return event;
  };

  function setup() {
    const events: string[] = [];
    const input = new Input({ jump: ['Space', 'ArrowUp'], duck: ['ArrowDown'] }, (action, pressed) =>
      events.push(`${action}:${pressed ? 'down' : 'up'}`),
    );
    return { input, events };
  }

  it('reports transitions only and ignores repeats', () => {
    const { input, events } = setup();
    input.keyDown(key('Space'));
    input.keyDown(key('Space', true));
    input.keyDown(key('Space'));
    input.keyUp(key('Space'));
    expect(events).toEqual(['jump:down', 'jump:up']);
  });

  it('keeps an action held while any of its keys is down', () => {
    const { input, events } = setup();
    input.keyDown(key('Space'));
    input.keyDown(key('ArrowUp'));
    input.keyUp(key('Space'));
    expect(input.isPressed('jump')).toBe(true);
    input.keyUp(key('ArrowUp'));
    expect(events).toEqual(['jump:down', 'jump:up']);
  });

  it('prevents defaults only for mapped keys', () => {
    const { input } = setup();
    const mapped = key('ArrowDown');
    const unmapped = key('KeyQ');
    expect(input.keyDown(mapped)).toBe(true);
    expect(input.keyDown(unmapped)).toBe(false);
    expect(mapped.prevented).toBe(true);
    expect(unmapped.prevented).toBe(false);
  });

  it('releases held actions on releaseAll and keymap change', () => {
    const { input, events } = setup();
    input.keyDown(key('ArrowDown'));
    input.setKeymap({ jump: ['KeyW'] });
    expect(events).toEqual(['duck:down', 'duck:up']);
    expect(input.actionsFor('Space')).toEqual([]);
    expect(input.actionsFor('KeyW')).toEqual(['jump']);
    input.keyUp(key('ArrowDown'));
    expect(events).toHaveLength(2);
  });

  it('formats key codes for hints', () => {
    expect(['Space', 'ArrowUp', 'KeyP', 'Digit1', 'Escape', 'Enter'].map(formatKey)).toEqual([
      'Space',
      '↑',
      'P',
      '1',
      'Esc',
      'Enter',
    ]);
  });
});

describe('computeFit', () => {
  it('scales fractionally to fill the available width', () => {
    expect(computeFit(600, 150, 1300, 700, 1)).toEqual({ cssWidth: 1300, cssHeight: 325, pixelRatio: 1300 / 600 });
    expect(computeFit(600, 150, 1300, 700, 2).pixelRatio).toBe((2 * 1300) / 600);
  });

  it('is limited by height when the container is too short', () => {
    expect(computeFit(600, 150, 2000, 200, 1)).toMatchObject({ cssWidth: 800, cssHeight: 200 });
  });

  it('shrinks fractionally when smaller than 1x, with a floor', () => {
    expect(computeFit(600, 150, 300, 700, 1).cssWidth).toBe(300);
    expect(computeFit(600, 150, 10, 10, 1).pixelRatio).toBe(0.25);
  });
});

describe('sprites', () => {
  it('parses rows into colour runs, skipping transparency', () => {
    const sprite = parseSprite(['aa.b', '.  a'], { a: '#111111', b: '#222222' });
    expect(sprite).toEqual({
      width: 4,
      height: 2,
      runs: [
        { x: 0, y: 0, length: 2, color: '#111111' },
        { x: 3, y: 0, length: 1, color: '#222222' },
        { x: 3, y: 1, length: 1, color: '#111111' },
      ],
    });
  });

  it('rejects ragged rows and unknown palette keys', () => {
    expect(() => parseSprite(['aa', 'a'], { a: '#000000' })).toThrow(/length/);
    expect(() => parseSprite(['az'], { a: '#000000' })).toThrow(/'z'/);
  });

  it('blends colours', () => {
    expect(lerpColor('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpColor('#102030', '#102030', 0.3)).toBe('#102030');
    expect(lerpColor('#000000', '#ffffff', 2)).toBe('#ffffff');
  });
});
