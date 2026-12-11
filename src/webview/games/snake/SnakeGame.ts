import type { GameOptionValue } from '../../../shared/types';
import type { Game, GameContext } from '../../engine/Game';
import { context2d, createCanvas, SpriteCache, type SpriteImage } from '../../engine/Sprites';
import type { ThemeInfo } from '../../engine/Theme';
import { BONUS, CELL, CELLS, COLS, FIELD_X, FIELD_Y, HEIGHT, MAX_LEVEL, ROWS, WIDTH } from './config';
import { toSnakeOptions } from './manifest';
import { WALL } from './mazes';
import { buildPalette, type SnakePalette } from './palette';
import { SOUNDS } from './sounds';
import { CRITTER_KEYS, HEAD_OFFSET, headKey, spriteRows, type SpriteKey } from './sprites';
import { Direction, SnakeWorld, stepCell } from './World';

const BODY_SIZE = CELL - 1;
const FIELD_WIDTH = COLS * CELL;
const FIELD_HEIGHT = ROWS * CELL;
const TIMER_X = FIELD_X + 10;
const TIMER_WIDTH = 40;

/** The drawing calls Snake needs, shared by on-screen and offscreen 2D contexts. */
type Pen = CanvasDrawImage & CanvasRect & CanvasFillStrokeStyles;

export class SnakeGame implements Game {
  private context!: GameContext;
  private world!: SnakeWorld;
  private palette!: SnakePalette;
  private buffer!: SpriteImage;
  private pen!: Pen;
  private readonly sprites = new SpriteCache<SpriteKey>(spriteRows);

  init(context: GameContext): void {
    this.context = context;
    this.world = new SnakeWorld(context.rng, { reducedMotion: context.reducedMotion }, (event) =>
      context.audio.play(SOUNDS[event]),
    );
    this.palette = buildPalette(context.theme);
    this.buffer = createCanvas(WIDTH, HEIGHT);
    this.pen = context2d(this.buffer);
  }

  get score(): number {
    return this.world.score;
  }

  get isOver(): boolean {
    return this.world.isOver;
  }

  get scoreFlash(): boolean {
    return this.world.flashMs > 0 && Math.floor(this.world.flashMs / 150) % 2 === 0;
  }

  get scoreDetail(): string {
    return this.world.scoreDetail;
  }

  configure(options: Readonly<Record<string, GameOptionValue>>): void {
    this.world.configure(toSnakeOptions(options));
  }

  reset(): void {
    this.world.reset();
  }

  update(dtMs: number): void {
    this.world.update(dtMs);
  }

  // Moves in whole cells like the original, so `alpha` is unused.
  render(): void {
    // Drawn at 1:1 and then scaled in one blit: at fractional scales, adjacent rects drawn directly would leave seams.
    const ctx = this.pen;
    const palette = this.palette;
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = palette.ink;
    this.drawFrame(ctx);
    this.drawWalls(ctx);
    this.drawLevel(ctx);
    this.drawFood(ctx);
    this.drawCritter(ctx);
    if (!this.world.hidden) {
      this.drawSnake(ctx);
    }
    this.context.ctx.drawImage(this.buffer, 0, 0);
  }

  onAction(action: string, pressed: boolean): void {
    if (!pressed) {
      return;
    }
    switch (action) {
      case 'up':
        this.world.turn(Direction.up);
        break;
      case 'right':
        this.world.turn(Direction.right);
        break;
      case 'down':
        this.world.turn(Direction.down);
        break;
      case 'left':
        this.world.turn(Direction.left);
        break;
    }
  }

  onThemeChange(theme: ThemeInfo): void {
    this.palette = buildPalette(theme);
  }

  dispose(): void {}

  private drawFrame(ctx: Pen): void {
    const left = FIELD_X - 2;
    const top = FIELD_Y - 2;
    const width = FIELD_WIDTH + 3;
    const height = FIELD_HEIGHT + 3;
    ctx.fillRect(left, top, width, 1);
    ctx.fillRect(left, top + height - 1, width, 1);
    ctx.fillRect(left, top, 1, height);
    ctx.fillRect(left + width - 1, top, 1, height);
  }

  /** Walls are hollow 3px blocks joined to wall neighbours, so the solid snake stands out against them. */
  private drawWalls(ctx: Pen): void {
    const grid = this.world.grid;
    const edge = BODY_SIZE - 1;
    for (let cell = 0; cell < CELLS; cell++) {
      if (grid[cell] !== WALL) {
        continue;
      }
      const x = cell % COLS;
      const y = (cell - x) / COLS;
      const px = FIELD_X + x * CELL;
      const py = FIELD_Y + y * CELL;
      ctx.fillRect(px, py, BODY_SIZE, 1);
      ctx.fillRect(px, py + edge, BODY_SIZE, 1);
      ctx.fillRect(px, py, 1, BODY_SIZE);
      ctx.fillRect(px + edge, py, 1, BODY_SIZE);
      if (x < COLS - 1 && grid[cell + 1] === WALL) {
        ctx.fillRect(px + BODY_SIZE, py, 1, 1);
        ctx.fillRect(px + BODY_SIZE, py + edge, 1, 1);
      }
      if (y < ROWS - 1 && grid[cell + COLS] === WALL) {
        ctx.fillRect(px, py + BODY_SIZE, 1, 1);
        ctx.fillRect(px + edge, py + BODY_SIZE, 1, 1);
      }
    }
  }

  /** One pip per level, right-aligned in the top strip. */
  private drawLevel(ctx: Pen): void {
    for (let i = 0; i < this.world.level && i < MAX_LEVEL; i++) {
      ctx.fillRect(WIDTH - 4 - i * 3, 2, 2, 3);
    }
  }

  private drawFood(ctx: Pen): void {
    const food = this.world.food;
    if (food >= 0) {
      ctx.drawImage(this.sprites.get('food', this.palette), cellX(food), cellY(food));
    }
  }

  private drawCritter(ctx: Pen): void {
    const { critter, critterKind, critterTicks } = this.world;
    if (critter < 0) {
      return;
    }
    const sprite = this.sprites.get(CRITTER_KEYS[critterKind], this.palette);
    ctx.drawImage(sprite, cellX(critter), cellY(critter));
    ctx.drawImage(sprite, FIELD_X, 2);
    ctx.fillStyle = this.palette.accent;
    ctx.fillRect(TIMER_X, 3, Math.ceil((TIMER_WIDTH * critterTicks) / BONUS.lifetimeTicks), 1);
    ctx.fillStyle = this.palette.ink;
  }

  private drawSnake(ctx: Pen): void {
    const world = this.world;
    const last = world.length - 1;
    for (let i = 0; i < last; i++) {
      const cell = world.cellAt(i);
      const px = cellX(cell);
      const py = cellY(cell);
      if (world.isSwallowed(i)) {
        ctx.fillRect(px, py, CELL, CELL);
      } else {
        ctx.fillRect(px, py, BODY_SIZE, BODY_SIZE);
      }
      this.drawJoint(ctx, cell, world.cellAt(i + 1));
    }

    const head = world.head;
    const ahead = stepCell(head, world.direction);
    const open =
      !world.dying &&
      (ahead === world.food || (world.critter >= 0 && (ahead === world.critter || ahead === world.critter + 1)));
    const [dx, dy] = HEAD_OFFSET[world.direction];
    ctx.drawImage(this.sprites.get(headKey(world.direction, open), this.palette), cellX(head) + dx, cellY(head) + dy);
  }

  /** Fills the 1px gap between consecutive segments; across a wrapped edge it fills the gap inside the field. */
  private drawJoint(ctx: Pen, from: number, to: number): void {
    if (stepCell(from, Direction.right) === to) {
      ctx.fillRect(cellX(from) + BODY_SIZE, cellY(from), 1, BODY_SIZE);
    } else if (stepCell(from, Direction.left) === to) {
      ctx.fillRect(cellX(to) + BODY_SIZE, cellY(to), 1, BODY_SIZE);
    } else if (stepCell(from, Direction.down) === to) {
      ctx.fillRect(cellX(from), cellY(from) + BODY_SIZE, BODY_SIZE, 1);
    } else {
      ctx.fillRect(cellX(to), cellY(to) + BODY_SIZE, BODY_SIZE, 1);
    }
  }
}

function cellX(cell: number): number {
  return FIELD_X + (cell % COLS) * CELL;
}

function cellY(cell: number): number {
  return FIELD_Y + Math.floor(cell / COLS) * CELL;
}
