import type { Rng } from '../../engine/Rng';
import {
  BLINK_PERIOD_MS,
  BONUS,
  CELLS,
  COLS,
  DEATH_BLINK_MS,
  FOODS_PER_LEVEL_UP,
  LEVEL_UP_FLASH_MS,
  MAX_LEVEL,
  MAX_QUEUED_TURNS,
  ROWS,
  START_LENGTH,
  TICK_MS_BY_LEVEL,
} from './config';
import { DEFAULT_LEVEL, DEFAULT_MAZE, MAZE_LABELS, type SnakeOptions } from './manifest';
import { EMPTY, getMaze } from './mazes';

export type SnakeEvent = 'eat' | 'bonus' | 'crash' | 'levelUp';

export const Direction = { up: 0, right: 1, down: 2, left: 3 } as const;
export type Direction = (typeof Direction)[keyof typeof Direction];

const DX = [0, 1, 0, -1] as const;
const DY = [-1, 0, 1, 0] as const;
const BODY = 2;

export interface WorldFlags {
  /** Skips the death blink and level-up flash. */
  readonly reducedMotion: boolean;
}

/** The cell one step from `cell` in `direction`, wrapping at every edge. */
export function stepCell(cell: number, direction: Direction): number {
  const x = (cell % COLS + DX[direction] + COLS) % COLS;
  const y = (Math.floor(cell / COLS) + DY[direction] + ROWS) % ROWS;
  return y * COLS + x;
}

export function bonusPoints(level: number, ticksLeft: number): number {
  const span = BONUS.maxMultiplier - BONUS.minMultiplier;
  return level * (BONUS.minMultiplier + Math.floor((span * ticksLeft) / BONUS.lifetimeTicks));
}

/** The Snake simulation, free of rendering so it can be tested and bot-played headlessly. */
export class SnakeWorld {
  /** Ring buffer of body cells, tail first; see `cellAt`. */
  readonly body = new Int16Array(CELLS);
  /** Per ring slot: 1 where food was swallowed, drawn as a bulge until the tail passes. */
  readonly swallowed = new Uint8Array(CELLS);
  /** `WALL`, `BODY` or `EMPTY` per cell. */
  readonly grid = new Uint8Array(CELLS);
  length = 0;
  direction: Direction = Direction.right;
  food = -1;
  /** Left cell of the two-cell bonus critter, or -1. */
  critter = -1;
  critterKind = 0;
  critterTicks = 0;
  score = 0;
  level: number = DEFAULT_LEVEL;
  foodsEaten = 0;
  isOver = false;
  dying = false;
  won = false;
  flashMs = 0;

  private tail = 0;
  private dyingMs = 0;
  private accumulator = 0;
  private readonly queue = new Int8Array(MAX_QUEUED_TURNS);
  private queued = 0;
  private options: SnakeOptions = { level: DEFAULT_LEVEL, maze: DEFAULT_MAZE };
  private pending: SnakeOptions | undefined;
  private current: SnakeOptions = this.options;

  constructor(
    private readonly rng: Rng,
    private readonly flags: WorldFlags,
    private readonly onEvent: (event: SnakeEvent) => void = () => {},
  ) {
    this.reset();
  }

  get head(): number {
    return this.body[(this.tail + this.length - 1) % CELLS];
  }

  /** Body cell `i`, counting from the tail (0) to the head (`length - 1`). */
  cellAt(i: number): number {
    return this.body[(this.tail + i) % CELLS];
  }

  isSwallowed(i: number): boolean {
    return this.swallowed[(this.tail + i) % CELLS] === 1;
  }

  /** True during the off phase of the death blink. */
  get hidden(): boolean {
    return this.dying && Math.floor(this.dyingMs / BLINK_PERIOD_MS) % 2 === 1;
  }

  get scoreDetail(): string {
    return `L${this.current.level} ${MAZE_LABELS[this.current.maze]}`;
  }

  /** Takes effect on the next `reset()`, never mid-run. */
  configure(options: SnakeOptions): void {
    this.pending = options;
  }

  reset(): void {
    if (this.pending) {
      this.options = this.pending;
      this.pending = undefined;
    }
    this.current = this.options;
    const maze = getMaze(this.current.maze);
    this.grid.set(maze.walls);
    this.swallowed.fill(0);
    this.tail = 0;
    this.length = START_LENGTH;
    const row = maze.start - (maze.start % COLS);
    for (let i = 0; i < START_LENGTH; i++) {
      const cell = row + ((maze.start % COLS) - (START_LENGTH - 1 - i) + COLS) % COLS;
      this.body[i] = cell;
      this.grid[cell] = BODY;
    }
    this.direction = Direction.right;
    this.queued = 0;
    this.accumulator = 0;
    this.critter = -1;
    this.critterTicks = 0;
    this.score = 0;
    this.level = this.current.level;
    this.foodsEaten = 0;
    this.isOver = false;
    this.dying = false;
    this.won = false;
    this.dyingMs = 0;
    this.flashMs = 0;
    this.food = -1;
    this.spawnFood();
  }

  turn(direction: Direction): void {
    if (this.dying || this.isOver || this.queued >= MAX_QUEUED_TURNS) {
      return;
    }
    const last = this.queued > 0 ? (this.queue[this.queued - 1] as Direction) : this.direction;
    if (direction === last || direction === (last + 2) % 4) {
      return;
    }
    this.queue[this.queued++] = direction;
  }

  update(dtMs: number): void {
    if (this.isOver) {
      return;
    }
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    if (this.dying) {
      this.dyingMs -= dtMs;
      if (this.dyingMs <= 0) {
        this.isOver = true;
      }
      return;
    }
    this.accumulator += dtMs;
    while (!this.dying && !this.isOver && this.accumulator >= TICK_MS_BY_LEVEL[this.level]) {
      this.accumulator -= TICK_MS_BY_LEVEL[this.level];
      this.tick();
    }
  }

  private tick(): void {
    if (this.queued > 0) {
      this.direction = this.queue[0] as Direction;
      this.queue.copyWithin(0, 1);
      this.queued--;
    }
    const next = stepCell(this.head, this.direction);
    const eats = next === this.food;
    const tailCell = this.body[this.tail];
    const tailMoves = !eats;
    if (this.grid[next] !== EMPTY && !(tailMoves && next === tailCell)) {
      this.die();
      return;
    }

    if (tailMoves) {
      this.grid[tailCell] = EMPTY;
      this.swallowed[this.tail] = 0;
      this.tail = (this.tail + 1) % CELLS;
      this.length--;
    }
    const slot = (this.tail + this.length) % CELLS;
    this.body[slot] = next;
    this.swallowed[slot] = eats ? 1 : 0;
    this.grid[next] = BODY;
    this.length++;

    if (this.critter >= 0 && (next === this.critter || next === this.critter + 1)) {
      this.score += bonusPoints(this.level, this.critterTicks);
      this.critter = -1;
      this.onEvent('bonus');
    } else if (this.critter >= 0 && --this.critterTicks <= 0) {
      this.critter = -1;
    }

    if (eats) {
      this.eat();
    }
  }

  private eat(): void {
    this.foodsEaten++;
    this.score += this.level;
    this.onEvent('eat');
    if (this.foodsEaten % FOODS_PER_LEVEL_UP === 0 && this.level < MAX_LEVEL) {
      this.level++;
      this.flashMs = this.flags.reducedMotion ? 0 : LEVEL_UP_FLASH_MS;
      this.onEvent('levelUp');
    }
    this.food = -1;
    if (!this.spawnFood()) {
      this.won = true;
      this.isOver = true;
      return;
    }
    if (this.foodsEaten % BONUS.everyFoods === 0 && this.critter < 0) {
      this.spawnCritter();
    }
  }

  private die(): void {
    this.dying = true;
    this.queued = 0;
    this.onEvent('crash');
    this.dyingMs = this.flags.reducedMotion ? 0 : DEATH_BLINK_MS;
    if (this.dyingMs <= 0) {
      this.isOver = true;
    }
  }

  private isFree(cell: number): boolean {
    return (
      this.grid[cell] === EMPTY &&
      cell !== this.food &&
      (this.critter < 0 || (cell !== this.critter && cell !== this.critter + 1))
    );
  }

  /** Picks uniformly among free cells; returns false when there is none. */
  private spawnFood(): boolean {
    let free = 0;
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.isFree(cell)) {
        free++;
      }
    }
    if (free === 0) {
      return false;
    }
    let pick = this.rng.int(0, free - 1);
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.isFree(cell) && pick-- === 0) {
        this.food = cell;
        break;
      }
    }
    return true;
  }

  private canHoldCritter(cell: number): boolean {
    return cell % COLS < COLS - 1 && this.isFree(cell) && this.isFree(cell + 1);
  }

  private spawnCritter(): void {
    let spots = 0;
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.canHoldCritter(cell)) {
        spots++;
      }
    }
    if (spots === 0) {
      return;
    }
    let pick = this.rng.int(0, spots - 1);
    for (let cell = 0; cell < CELLS; cell++) {
      if (this.canHoldCritter(cell) && pick-- === 0) {
        this.critter = cell;
        break;
      }
    }
    this.critterKind = this.rng.int(0, BONUS.kinds - 1);
    this.critterTicks = BONUS.lifetimeTicks;
  }
}
