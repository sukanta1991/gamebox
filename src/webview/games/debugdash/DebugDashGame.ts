import type { GameOptionValue } from '../../../shared/types';
import type { Game, GameContext } from '../../engine/Game';
import { context2d, createCanvas, SpriteCache, type SpriteImage } from '../../engine/Sprites';
import type { ThemeInfo } from '../../engine/Theme';
import type { Bug } from './bugs';
import { drawCircuit } from './circuit';
import { BLINK_PERIOD_MS, CELL, CELLS, COFFEE, COLS, FIELD_X, FIELD_Y, FREEZE_WARNING_MS, HEIGHT, ROWS, WIDTH } from './config';
import { toDebugDashOptions } from './manifest';
import { Direction, type Maze, Tile } from './mazes';
import { buildColors, type DebugDashColors } from './palette';
import { SOUNDS } from './sounds';
import { BUG_KEYS, FRAGMENT_KEYS, ROBOT_KEYS, type SpriteKey, spriteRows } from './sprites';
import { columnOf, DebugDashWorld, rowOf } from './World';

/** The drawing calls the game needs, shared by on-screen and offscreen 2D contexts. */
type Pen = CanvasDrawImage & CanvasRect & CanvasFillStrokeStyles & CanvasCompositing;

const SPRITE_SIZE = 9;
const STRIP_Y = 1;
const LIFE_WIDTH = 11;
const MAX_LIVES_SHOWN = 5;
const TIMER_WIDTH = 80;
const TIMER_X = (WIDTH - TIMER_WIDTH) / 2;
const MAX_LEVEL_PIPS = 10;
/** Animation frames per cell walked. */
const STRIDES = 4;

export class DebugDashGame implements Game {
  private context!: GameContext;
  private world!: DebugDashWorld;
  private colors!: DebugDashColors;
  private buffer!: SpriteImage;
  private pen!: Pen;
  private circuit!: SpriteImage;
  /** What the circuit layer currently shows. */
  private drawnMaze: Maze | undefined;
  private readonly sprites = new SpriteCache<SpriteKey>(spriteRows);

  init(context: GameContext): void {
    this.context = context;
    this.world = new DebugDashWorld(context.rng, (event) => context.audio.play(SOUNDS[event]));
    this.colors = buildColors(context.theme);
    this.buffer = createCanvas(WIDTH, HEIGHT);
    this.pen = context2d(this.buffer);
    this.circuit = createCanvas(COLS * CELL, ROWS * CELL);
  }

  get score(): number {
    return this.world.score;
  }

  get isOver(): boolean {
    return this.world.isOver;
  }

  get scoreFlash(): boolean {
    return this.world.phase === 'cleared' && this.blinkOff(this.world.phaseMs);
  }

  get scoreDetail(): string {
    return this.world.scoreDetail;
  }

  configure(options: Readonly<Record<string, GameOptionValue>>): void {
    this.world.configure(toDebugDashOptions(options));
  }

  reset(): void {
    this.world.reset();
  }

  update(dtMs: number): void {
    this.world.update(dtMs);
  }

  onAction(action: string, pressed: boolean): void {
    if (!pressed) {
      return;
    }
    switch (action) {
      case 'up':
        this.world.steer(Direction.up);
        break;
      case 'right':
        this.world.steer(Direction.right);
        break;
      case 'down':
        this.world.steer(Direction.down);
        break;
      case 'left':
        this.world.steer(Direction.left);
        break;
    }
  }

  onThemeChange(theme: ThemeInfo): void {
    this.colors = buildColors(theme);
    this.drawnMaze = undefined;
  }

  dispose(): void {}

  render(): void {
    // Drawn at 1:1 and then scaled in one blit, so fractional scales leave no seams between sprites.
    const ctx = this.pen;
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.colors.sprites.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    this.drawStrip(ctx);
    this.drawWalls(ctx);
    this.drawItems(ctx);
    for (const bug of this.world.bugs) {
      this.drawBug(ctx, bug);
    }
    this.drawRobot(ctx);
    this.context.ctx.drawImage(this.buffer, 0, 0);
  }

  /** True during the off half of a blink; never with reduced motion. */
  private blinkOff(ms: number): boolean {
    return !this.context.reducedMotion && Math.floor(ms / BLINK_PERIOD_MS) % 2 === 1;
  }

  private drawSprite(ctx: Pen, key: SpriteKey, x: number, y: number): void {
    ctx.drawImage(this.sprites.get(key, this.colors.sprites), x, y);
  }

  private drawAtCell(ctx: Pen, key: SpriteKey, cell: number): void {
    this.drawSprite(ctx, key, FIELD_X + (cell % COLS) * CELL, FIELD_Y + Math.floor(cell / COLS) * CELL);
  }

  /** Blanks what lies under a character, so its outline stays clear of the fragments. */
  private clearUnder(ctx: Pen, x: number, y: number): void {
    ctx.fillStyle = this.colors.sprites.background;
    ctx.fillRect(x, y, SPRITE_SIZE, SPRITE_SIZE);
  }

  /** Lives on the left, the freeze or coffee timer in the middle, one pip per level on the right. */
  private drawStrip(ctx: Pen): void {
    const { world } = this;
    for (let i = 0; i < world.lives && i < MAX_LIVES_SHOWN; i++) {
      this.drawSprite(ctx, ROBOT_KEYS[Direction.right][0], FIELD_X + i * LIFE_WIDTH, STRIP_Y);
    }
    if (world.freezeMs > 0) {
      this.drawTimer(ctx, 'breakpoint', world.freezeMs / world.tuning.freezeMs);
    } else if (world.boostMs > 0) {
      this.drawTimer(ctx, 'coffee', world.boostMs / COFFEE.boostMs);
    }
    ctx.fillStyle = this.colors.sprites.ink;
    for (let i = 0; i < world.level && i < MAX_LEVEL_PIPS; i++) {
      ctx.fillRect(WIDTH - FIELD_X - 3 - i * 5, STRIP_Y + 2, 3, 6);
    }
  }

  private drawTimer(ctx: Pen, icon: SpriteKey, fraction: number): void {
    this.drawSprite(ctx, icon, TIMER_X - 12, STRIP_Y);
    ctx.fillStyle = this.colors.sprites.accent;
    ctx.fillRect(TIMER_X, STRIP_Y + 3, Math.ceil(TIMER_WIDTH * fraction), 3);
  }

  private drawWalls(ctx: Pen): void {
    const { maze, phase, phaseMs } = this.world;
    if (this.drawnMaze !== maze) {
      const { background, ink } = this.colors.sprites;
      const layer = context2d(this.circuit);
      layer.fillStyle = background;
      layer.fillRect(0, 0, COLS * CELL, ROWS * CELL);
      drawCircuit(layer, maze.tiles, ink, background);
      this.drawnMaze = maze;
    }
    const dimmed = phase === 'cleared' && this.blinkOff(phaseMs);
    ctx.globalAlpha = dimmed ? this.colors.traceAlpha / 2 : this.colors.traceAlpha;
    ctx.drawImage(this.circuit, FIELD_X, FIELD_Y);
    ctx.globalAlpha = 1;
  }

  private drawItems(ctx: Pen): void {
    const { tiles, maze, coffee } = this.world;
    ctx.globalAlpha = this.colors.fragmentAlpha;
    for (let cell = 0; cell < CELLS; cell++) {
      if (tiles[cell] === Tile.fragment) {
        this.drawAtCell(ctx, FRAGMENT_KEYS[cell % FRAGMENT_KEYS.length], cell);
      }
    }
    ctx.globalAlpha = 1;
    for (const cell of maze.breakpoints) {
      if (tiles[cell] === Tile.breakpoint) {
        this.drawAtCell(ctx, 'breakpoint', cell);
      }
    }
    // A pad shows whether it can be used now, which depends on the bugs near the other one.
    const [first, second] = maze.pads;
    this.drawAtCell(ctx, this.world.isPadBlocked(second) ? 'padShut' : 'pad', first);
    this.drawAtCell(ctx, this.world.isPadBlocked(first) ? 'padShut' : 'pad', second);
    if (coffee >= 0) {
      this.drawAtCell(ctx, 'coffee', coffee);
    }
  }

  private drawBug(ctx: Pen, bug: Bug): void {
    if (bug.hatchMs > 0) {
      this.drawAtCell(ctx, 'egg', bug.cell);
      return;
    }
    const x = FIELD_X + Math.round(columnOf(bug) * CELL);
    const y = FIELD_Y + Math.round(rowOf(bug) * CELL);
    const key = BUG_KEYS[bug.kind][Math.floor(bug.progress * STRIDES) % 2];
    this.clearUnder(ctx, x, y);
    const { freezeMs } = this.world;
    if (freezeMs <= 0) {
      this.drawSprite(ctx, key, x, y);
      return;
    }
    ctx.globalAlpha = this.colors.frozenAlpha;
    this.drawSprite(ctx, key, x, y);
    ctx.globalAlpha = 1;
    if (freezeMs > FREEZE_WARNING_MS || !this.blinkOff(freezeMs)) {
      this.drawSprite(ctx, 'frozen', x - 1, y - 1);
    }
  }

  private drawRobot(ctx: Pen): void {
    const { robot, phase, phaseMs, graceMs } = this.world;
    if ((phase === 'hit' && this.blinkOff(phaseMs)) || (graceMs > 0 && this.blinkOff(graceMs))) {
      return;
    }
    const key = ROBOT_KEYS[robot.direction][Math.floor(robot.progress * STRIDES) % 2];
    const x = FIELD_X + Math.round(columnOf(robot) * CELL);
    const y = FIELD_Y + Math.round(rowOf(robot) * CELL);
    this.clearUnder(ctx, x, y);
    this.drawSprite(ctx, key, x, y);
  }
}
