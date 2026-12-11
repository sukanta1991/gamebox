import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Tone } from '../../../../src/webview/engine/AudioSynth';
import type { GameContext } from '../../../../src/webview/engine/Game';
import { createRng } from '../../../../src/webview/engine/Rng';
import type { ThemeInfo } from '../../../../src/webview/engine/Theme';
import { CELL, COLS, FIELD_X, FIELD_Y, HEIGHT, TICK_MS_BY_LEVEL, WIDTH } from '../../../../src/webview/games/snake/config';
import { DEFAULT_LEVEL } from '../../../../src/webview/games/snake/manifest';
import { SnakeGame } from '../../../../src/webview/games/snake/SnakeGame';
import { SOUNDS } from '../../../../src/webview/games/snake/sounds';
import { Direction, type SnakeWorld, stepCell } from '../../../../src/webview/games/snake/World';

/** A pixel buffer that records the colour of every `fillRect` and copies sprites on `drawImage`. */
class FakeContext {
  fillStyle = '';
  imageSmoothingEnabled = true;
  readonly pixels: (string | undefined)[];

  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.pixels = new Array<string | undefined>(width * height).fill(undefined);
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    for (let py = Math.max(0, y); py < Math.min(this.height, y + h); py++) {
      for (let px = Math.max(0, x); px < Math.min(this.width, x + w); px++) {
        this.pixels[py * this.width + px] = this.fillStyle;
      }
    }
  }

  drawImage(image: FakeCanvas, dx: number, dy: number): void {
    const source = image.getContext();
    for (let y = 0; y < source.height; y++) {
      for (let x = 0; x < source.width; x++) {
        const color = source.pixels[y * source.width + x];
        const tx = dx + x;
        const ty = dy + y;
        if (color !== undefined && tx >= 0 && ty >= 0 && tx < this.width && ty < this.height) {
          this.pixels[ty * this.width + tx] = color;
        }
      }
    }
  }

  pixel(x: number, y: number): string | undefined {
    return this.pixels[y * this.width + x];
  }
}

/** Stands in for `OffscreenCanvas`, which the sprite cache uses to pre-render sprites. */
class FakeCanvas {
  private readonly context: FakeContext;

  constructor(
    public width: number,
    public height: number,
  ) {
    this.context = new FakeContext(width, height);
  }

  getContext(): FakeContext {
    return this.context;
  }
}

const DARK: ThemeInfo = { kind: 'dark', background: '#000001', foreground: '#00000f', accent: '#0000aa' };
const LIGHT: ThemeInfo = { kind: 'light', background: '#fffffe', foreground: '#111111', accent: '#aa0000' };

function setup({ reducedMotion = true, theme = DARK, options = {} }: { reducedMotion?: boolean; theme?: ThemeInfo; options?: Record<string, string | number> } = {}) {
  const screen = new FakeContext(WIDTH, HEIGHT);
  const played: (readonly Tone[])[] = [];
  const context = {
    ctx: screen as unknown as CanvasRenderingContext2D,
    width: WIDTH,
    height: HEIGHT,
    rng: createRng(1),
    audio: { play: (tones: readonly Tone[]) => played.push(tones) },
    theme,
    reducedMotion,
  } as unknown as GameContext;
  const game = new SnakeGame();
  game.init(context);
  game.configure(options);
  game.reset();
  const world = (game as unknown as { world: SnakeWorld }).world;
  return { game, world, screen, played };
}

function tick(game: SnakeGame, world: SnakeWorld): void {
  game.update(TICK_MS_BY_LEVEL[world.level]);
}

function cellX(cell: number): number {
  return FIELD_X + (cell % COLS) * CELL;
}

function cellY(cell: number): number {
  return FIELD_Y + Math.floor(cell / COLS) * CELL;
}

beforeAll(() => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('SnakeGame state', () => {
  it('starts a fresh run with default options', () => {
    const { game } = setup();
    expect(game.score).toBe(0);
    expect(game.isOver).toBe(false);
    expect(game.scoreFlash).toBe(false);
    expect(game.scoreDetail).toBe(`L${DEFAULT_LEVEL} No maze`);
  });

  it('applies configured options from the next reset', () => {
    const { game } = setup();
    game.configure({ level: 3, maze: 'box' });
    expect(game.scoreDetail).toBe(`L${DEFAULT_LEVEL} No maze`);
    game.reset();
    expect(game.scoreDetail).toBe('L3 Box');
  });

  it('falls back to defaults for invalid options', () => {
    const { game } = setup({ options: { level: 42, maze: '<script>' } });
    expect(game.scoreDetail).toBe(`L${DEFAULT_LEVEL} No maze`);
  });

  it('ignores key releases and unrelated actions', () => {
    const { game, world } = setup();
    world.food = -1;
    const start = world.head;
    game.onAction('down', false);
    game.onAction('jump', true);
    game.onAction('pause', true);
    tick(game, world);
    expect(world.head).toBe(stepCell(start, Direction.right));
  });

  it.each([
    ['up', Direction.up, []],
    ['down', Direction.down, []],
    ['left', Direction.left, ['up']],
    ['right', Direction.right, ['up']],
  ] as const)('turns %s on key press', (action, direction, before) => {
    const { game, world } = setup();
    world.food = -1;
    for (const earlier of before) {
      game.onAction(earlier, true);
      tick(game, world);
    }
    const from = world.head;
    game.onAction(action, true);
    tick(game, world);
    expect(world.direction).toBe(direction);
    expect(world.head).toBe(stepCell(from, direction));
  });

  it('plays the eat sound and scores food', () => {
    const { game, world, played } = setup();
    world.food = stepCell(world.head, Direction.right);
    tick(game, world);
    expect(game.score).toBe(DEFAULT_LEVEL);
    expect(played).toEqual([SOUNDS.eat]);
  });

  it('plays the crash sound and ends the run', () => {
    const { game, world, played } = setup({ options: { maze: 'box' } });
    world.food = -1;
    for (let i = 0; i < COLS && !game.isOver; i++) {
      tick(game, world);
    }
    expect(game.isOver).toBe(true);
    expect(played).toEqual([SOUNDS.crash]);
  });

  it('blinks the score after a level-up, unless motion is reduced', () => {
    for (const reducedMotion of [false, true]) {
      const { game, world } = setup({ reducedMotion, options: { level: 8 } });
      for (let i = 0; i < 10; i++) {
        world.critter = -1;
        world.food = stepCell(world.head, world.direction);
        tick(game, world);
      }
      expect(world.level).toBe(9);
      expect(game.scoreFlash).toBe(!reducedMotion);
      if (!reducedMotion) {
        world.food = -1;
        game.update(150);
        expect(game.scoreFlash).toBe(false);
      }
    }
  });

  it('disposes without error', () => {
    const { game } = setup();
    expect(() => game.dispose()).not.toThrow();
  });
});

describe('SnakeGame rendering', () => {
  it('clears to the theme background and draws the frame with a 1px gap', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    game.render();
    expect(screen.pixel(WIDTH - 1, HEIGHT - 1)).toBe(DARK.background);
    for (const [x, y] of [
      [0, 8],
      [82, 8],
      [0, 46],
      [82, 46],
    ]) {
      expect(screen.pixel(x, y), `${x},${y}`).toBe(DARK.foreground);
    }
    expect(screen.pixel(1, 9)).toBe(DARK.background);
  });

  it('draws one level pip per level', () => {
    const { game, screen } = setup({ options: { level: 3 } });
    game.render();
    for (let i = 0; i < 3; i++) {
      expect(screen.pixel(WIDTH - 4 - i * 3, 2)).toBe(DARK.foreground);
    }
    expect(screen.pixel(WIDTH - 4 - 3 * 3, 2)).toBe(DARK.background);
  });

  it('draws walls hollow and joined to their neighbours', () => {
    const { game, world, screen } = setup({ options: { maze: 'box' } });
    world.food = -1;
    game.render();
    expect(screen.pixel(FIELD_X, FIELD_Y)).toBe(DARK.foreground);
    expect(screen.pixel(FIELD_X + 1, FIELD_Y + 1)).toBe(DARK.background);
    expect(screen.pixel(FIELD_X + 3, FIELD_Y)).toBe(DARK.foreground);
    expect(screen.pixel(FIELD_X + 3, FIELD_Y + 1)).toBe(DARK.background);
  });

  it('draws each frame offscreen and blits it to the screen in one call', () => {
    const { game, screen } = setup();
    const fillRect = vi.spyOn(screen, 'fillRect');
    const drawImage = vi.spyOn(screen, 'drawImage');
    game.render();
    expect(fillRect).not.toHaveBeenCalled();
    expect(drawImage).toHaveBeenCalledTimes(1);
    const [image, x, y] = drawImage.mock.calls[0];
    expect([image.width, image.height, x, y]).toEqual([WIDTH, HEIGHT, 0, 0]);
  });

  it('draws the food sprite in the accent colour', () => {
    const { game, world, screen } = setup();
    world.food = 0;
    game.render();
    expect(screen.pixel(cellX(0) + 1, cellY(0))).toBe(DARK.accent);
    expect(screen.pixel(cellX(0) + 1, cellY(0) + 1)).toBe(DARK.background);
  });

  it('draws the critter, its strip icon and a timer bar in the accent colour', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    world.critter = 0;
    world.critterKind = 0;
    world.critterTicks = 20;
    game.render();
    expect(screen.pixel(cellX(0), cellY(0))).toBe(DARK.accent);
    expect(screen.pixel(FIELD_X, 2)).toBe(DARK.accent);
    const timerX = FIELD_X + 10;
    expect(screen.pixel(timerX, 3)).toBe(DARK.accent);
    expect(screen.pixel(timerX + 19, 3)).toBe(DARK.accent);
    expect(screen.pixel(timerX + 20, 3)).toBe(DARK.background);
  });

  it('draws the body with joints between segments', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    game.render();
    const tail = world.cellAt(0);
    expect(screen.pixel(cellX(tail), cellY(tail))).toBe(DARK.foreground);
    expect(screen.pixel(cellX(tail) + 3, cellY(tail) + 1)).toBe(DARK.foreground);
    expect(screen.pixel(cellX(tail) + 1, cellY(tail) + 3)).toBe(DARK.background);
  });

  it('draws joints for upward and leftward segments', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    game.onAction('up', true);
    tick(game, world);
    tick(game, world);
    game.onAction('left', true);
    tick(game, world);
    tick(game, world);
    game.render();
    const above = world.cellAt(1);
    expect(stepCell(world.cellAt(0), Direction.up)).toBe(above);
    expect(screen.pixel(cellX(above) + 1, cellY(above) + 3)).toBe(DARK.foreground);
    const left = world.cellAt(4);
    expect(stepCell(world.cellAt(3), Direction.left)).toBe(left);
    expect(screen.pixel(cellX(left) + 3, cellY(left) + 1)).toBe(DARK.foreground);
  });

  it('draws joints for downward segments', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    game.onAction('down', true);
    tick(game, world);
    game.render();
    const from = world.cellAt(world.length - 2);
    expect(stepCell(from, Direction.down)).toBe(world.head);
    expect(screen.pixel(cellX(from) + 1, cellY(from) + 3)).toBe(DARK.foreground);
  });

  it('draws a joint inside the field across a wrapped edge', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    const row = world.head - (world.head % COLS);
    while (world.head % COLS !== 0) {
      tick(game, world);
    }
    game.render();
    const lastColumn = row + COLS - 1;
    expect(screen.pixel(cellX(lastColumn) + 3, cellY(lastColumn) + 1)).toBe(DARK.foreground);
  });

  it('draws swallowed food as a bulge', () => {
    const { game, world, screen } = setup();
    const eaten = stepCell(world.head, Direction.right);
    world.food = eaten;
    tick(game, world);
    world.food = -1;
    tick(game, world);
    game.render();
    expect(screen.pixel(cellX(eaten) + 3, cellY(eaten) + 3)).toBe(DARK.foreground);
    const plain = world.cellAt(0);
    expect(screen.pixel(cellX(plain) + 3, cellY(plain) + 3)).toBe(DARK.background);
  });

  it('opens the mouth when food is straight ahead', () => {
    const { game, world, screen } = setup();
    const head = world.head;
    world.food = -1;
    game.render();
    expect(screen.pixel(cellX(head) + 2, cellY(head) + 1)).toBe(DARK.foreground);
    expect(screen.pixel(cellX(head) + 3, cellY(head) + 1)).toBe(DARK.foreground);

    world.food = stepCell(head, Direction.right);
    game.render();
    expect(screen.pixel(cellX(head) + 2, cellY(head) + 1)).toBe(DARK.background);
    expect(screen.pixel(cellX(head) + 3, cellY(head) + 1)).toBe(DARK.background);
  });

  it('offsets the head so the snout sits in the gap ahead and its sides in the gaps beside', () => {
    const { game, world, screen } = setup();
    world.food = -1;
    game.render();
    const start = world.head;
    expect(screen.pixel(cellX(start) + 1, cellY(start) - 1)).toBe(DARK.foreground);
    expect(screen.pixel(cellX(start) + 1, cellY(start) + 3)).toBe(DARK.foreground);

    game.onAction('up', true);
    tick(game, world);
    game.render();
    const head = world.head;
    expect(screen.pixel(cellX(head) + 1, cellY(head) - 1)).toBe(DARK.foreground);
    expect(screen.pixel(cellX(head) - 1, cellY(head))).toBe(DARK.foreground);
    expect(screen.pixel(cellX(head) + 3, cellY(head))).toBe(DARK.foreground);
  });

  it('hides the snake during the off phase of the death blink', () => {
    const { game, world, screen } = setup({ reducedMotion: false, options: { maze: 'box' } });
    world.food = -1;
    while (!world.dying) {
      tick(game, world);
    }
    const tail = world.cellAt(0);
    game.render();
    expect(screen.pixel(cellX(tail), cellY(tail))).toBe(DARK.foreground);
    while (!world.hidden) {
      game.update(1);
    }
    game.render();
    expect(screen.pixel(cellX(tail), cellY(tail))).toBe(DARK.background);
    expect(game.isOver).toBe(false);
  });

  it('redraws in the new colours after a theme change', () => {
    const { game, world, screen } = setup();
    world.food = 0;
    game.render();
    game.onThemeChange(LIGHT);
    game.render();
    expect(screen.pixel(WIDTH - 1, HEIGHT - 1)).toBe(LIGHT.background);
    expect(screen.pixel(cellX(0) + 1, cellY(0))).toBe(LIGHT.accent);
    expect(screen.pixels).not.toContain(DARK.foreground);
  });
});
