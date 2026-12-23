import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Tone } from '../../../../src/webview/engine/AudioSynth';
import type { GameContext } from '../../../../src/webview/engine/Game';
import { createRng } from '../../../../src/webview/engine/Rng';
import type { ThemeInfo, ThemeKind } from '../../../../src/webview/engine/Theme';
import { CELL, COFFEE, COLS, FIELD_X, FIELD_Y, HEIGHT, WIDTH } from '../../../../src/webview/games/debugdash/config';
import { DebugDashGame } from '../../../../src/webview/games/debugdash/DebugDashGame';
import { DEBUG_DASH_MAZES } from '../../../../src/webview/games/debugdash/manifest';
import { Direction, Tile } from '../../../../src/webview/games/debugdash/mazes';
import { SOUNDS } from '../../../../src/webview/games/debugdash/sounds';
import type { DebugDashWorld } from '../../../../src/webview/games/debugdash/World';

/** Records the colour of every pixel; opacity is ignored. */
class FakeContext {
  fillStyle = '';
  globalAlpha = 1;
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
    source.pixels.forEach((color, i) => {
      const x = dx + (i % source.width);
      const y = dy + Math.floor(i / source.width);
      if (color !== undefined && x >= 0 && y >= 0 && x < this.width && y < this.height) {
        this.pixels[y * this.width + x] = color;
      }
    });
  }

  /** The distinct colours inside one maze cell. */
  cellColors(cell: number): Set<string | undefined> {
    const colors = new Set<string | undefined>();
    const left = FIELD_X + (cell % COLS) * CELL;
    const top = FIELD_Y + Math.floor(cell / COLS) * CELL;
    for (let y = top; y < top + CELL; y++) {
      for (let x = left; x < left + CELL; x++) {
        colors.add(this.pixels[y * this.width + x]);
      }
    }
    return colors;
  }
}

class FakeCanvas {
  private context: FakeContext | undefined;

  constructor(
    public width: number,
    public height: number,
  ) {}

  getContext(): FakeContext {
    this.context ??= new FakeContext(this.width, this.height);
    return this.context;
  }
}

const theme = (kind: ThemeKind): ThemeInfo => ({ kind, background: '#000001', foreground: '#00000f', accent: '#0000aa' });

function setup({ kind = 'dark', reducedMotion = true }: { kind?: ThemeKind; reducedMotion?: boolean } = {}) {
  const screen = new FakeContext(WIDTH, HEIGHT);
  const played: (readonly Tone[])[] = [];
  const game = new DebugDashGame();
  game.init({
    ctx: screen,
    width: WIDTH,
    height: HEIGHT,
    rng: createRng(1),
    audio: { play: (tones: readonly Tone[]) => played.push(tones) },
    theme: theme(kind),
    reducedMotion,
  } as unknown as GameContext);
  game.reset();
  const world = (game as unknown as { world: DebugDashWorld }).world;
  return { game, world, screen, played };
}

beforeAll(() => {
  vi.stubGlobal('OffscreenCanvas', FakeCanvas);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe('DebugDashGame input', () => {
  it.each([
    ['up', Direction.up],
    ['right', Direction.right],
    ['down', Direction.down],
    ['left', Direction.left],
  ])('steers %s on press only', (action, direction) => {
    const { game, world } = setup();
    // A crossing in the Stack maze with all four ways open.
    const crossing = 5 * COLS + 9;
    world.robot.cell = crossing;
    game.onAction(action, false);
    game.onAction('jump', true);
    game.onAction('constructor', true);
    game.update(20);
    expect(world.robot.progress).toBe(0);
    game.onAction(action, true);
    game.update(20);
    expect(world.robot.direction).toBe(direction);
    expect(world.robot.progress).toBeGreaterThan(0);
  });

  it('plays a sound for what happens and reports the score', () => {
    const { game, played } = setup();
    game.onAction('left', true);
    game.update(200);
    expect(played).toEqual([SOUNDS.fragment]);
    expect(game.score).toBe(5);
    expect(game.scoreDetail).toBe('Normal Stack');
  });
});

describe('DebugDashGame drawing', () => {
  it.each(['dark', 'light', 'high-contrast', 'high-contrast-light'] as const)('draws every element in a %s theme', (kind) => {
    const { game, world, screen } = setup({ kind });
    [world.coffee] = world.maze.coffeeSpots;
    const { background, accent, foreground } = theme(kind);
    game.render();
    expect(screen.pixels).not.toContain(undefined);
    for (const cell of [world.robot.cell, world.coffee, ...world.maze.pads, ...world.maze.breakpoints, ...world.maze.nests]) {
      expect(screen.cellColors(cell).size, `cell ${cell}`).toBeGreaterThan(1);
    }
    const bugColors = new Set(world.maze.nests.flatMap((cell) => [...screen.cellColors(cell)]));
    bugColors.delete(background);
    if (kind.startsWith('high-contrast')) {
      expect(new Set(screen.pixels)).toEqual(new Set([background, accent, foreground]));
      expect(bugColors).toEqual(new Set([foreground]));
    } else {
      expect(bugColors.size).toBe(3);
    }
  });

  it('marks frozen bugs, shows eggs, and shows the freeze and coffee timers', () => {
    const { game, world, screen } = setup();
    game.render();
    const normal = screen.pixels.slice();
    world.freezeMs = 1000;
    world.bugs[1].layEgg(1000);
    game.render();
    const frozen = screen.pixels.slice();
    expect(frozen).not.toEqual(normal);
    const timer = (pixels: readonly unknown[]) => pixels.slice(4 * WIDTH, 5 * WIDTH).filter((color) => color === '#0000aa').length;
    expect(timer(frozen)).toBeGreaterThan(timer(normal));
    world.freezeMs = 0;
    world.boostMs = COFFEE.boostMs;
    game.render();
    expect(timer(screen.pixels)).toBeGreaterThan(timer(frozen));
  });

  it.each(DEBUG_DASH_MAZES)('draws an unbroken outer frame around %s', (maze) => {
    const { game, screen } = setup();
    game.configure({ maze });
    game.reset();
    game.render();
    const row = (FIELD_Y + CELL / 2) * WIDTH;
    const frame = screen.pixels.slice(row + FIELD_X + CELL, row + FIELD_X + (COLS - 1) * CELL);
    // Solder pads have a two-pixel hole; any longer gap is a break in the frame.
    expect(frame.map((color) => (color === '#00000f' ? '#' : '.')).join('')).not.toMatch(/\.{3}/);
  });

  it('redraws the walls after a theme change', () => {
    const { game, screen } = setup();
    game.render();
    game.onThemeChange({ kind: 'light', background: '#fffffe', foreground: '#111111', accent: '#aa0000' });
    game.render();
    for (const old of ['#000001', '#00000f', '#0000aa']) {
      expect(screen.pixels).not.toContain(old);
    }
  });

  it.each([false, true])('blinks after a hit and a clear only without reduced motion (%s)', (reducedMotion) => {
    const { game, world } = setup({ reducedMotion });
    const cell = world.robot.cell;
    world.tiles[cell] = Tile.floor;
    world.phase = 'hit';
    const seen = new Set<boolean>();
    const screen = (game as unknown as { context: { ctx: FakeContext } }).context.ctx;
    for (const phaseMs of [100, 200, 350]) {
      world.phaseMs = phaseMs;
      game.render();
      seen.add(screen.cellColors(cell).size > 1);
    }
    expect(seen).toEqual(new Set(reducedMotion ? [true] : [true, false]));

    world.phase = 'cleared';
    world.phaseMs = 200;
    expect(game.scoreFlash).toBe(!reducedMotion);
  });
});
