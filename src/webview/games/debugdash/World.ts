import { MAX_SCORE } from '../../../shared/scoring';
import type { Rng } from '../../engine/Rng';
import { Bug, BugKind, type BugSenses } from './bugs';
import {
  BUG_SPEED_PER_LEVEL,
  CELLS,
  CLEARED_MS,
  COFFEE,
  COFFEE_SPEED_FACTOR,
  COLS,
  CONTACT_CELLS,
  DIFFICULTY,
  type DifficultyTuning,
  EXTRA_LIFE_SCORE,
  GRACE_MS,
  HATCH_CLEARANCE,
  HATCH_MS,
  HIT_MS,
  MAX_BUG_SPEED,
  MAX_BUG_SPEED_BONUS,
  MAX_STEP_MS,
  MAX_UPDATE_MS,
  PAD_CLEARANCE,
  POINTS,
  ROBOT_SPEED,
  START_LIVES,
} from './config';
import {
  DEBUG_DASH_MAZES,
  type DebugDashOptions,
  DEFAULT_DIFFICULTY,
  DEFAULT_MAZE,
  DIFFICULTY_LABELS,
  MAZE_LABELS,
} from './manifest';
import { Direction, DX, DY, getMaze, gridDistance, type Maze, neighbour, opposite, Tile } from './mazes';

export type DebugDashEvent = 'fragment' | 'freeze' | 'squash' | 'coffee' | 'pad' | 'hit' | 'extraLife' | 'clear' | 'gameOver';

/** `hit` and `cleared` are short pauses before the next start. */
export type Phase = 'playing' | 'hit' | 'cleared' | 'over';

export interface Robot {
  cell: number;
  direction: Direction;
  /** Fraction of the way to the next cell in `direction`. */
  progress: number;
}

interface Mover {
  readonly cell: number;
  readonly direction: Direction;
  readonly progress: number;
}

export function columnOf(mover: Mover): number {
  return (mover.cell % COLS) + DX[mover.direction] * mover.progress;
}

export function rowOf(mover: Mover): number {
  return Math.floor(mover.cell / COLS) + DY[mover.direction] * mover.progress;
}

/** The Debug Dash simulation, free of rendering so it can be tested and bot-played headlessly. */
export class DebugDashWorld {
  /** A `Tile` per cell; collected items become floor. */
  readonly tiles = new Uint8Array(CELLS);
  readonly robot: Robot = { cell: 0, direction: Direction.right, progress: 0 };
  readonly bugs: readonly Bug[];
  maze: Maze = getMaze(DEFAULT_MAZE);
  phase: Phase = 'playing';
  phaseMs = 0;
  score = 0;
  lives = START_LIVES;
  level = 1;
  fragmentsLeft = 0;
  freezeMs = 0;
  graceMs = 0;
  boostMs = 0;
  /** Cell of the coffee, or -1. */
  coffee = -1;
  coffeeMs = 0;

  private wanted: Direction | undefined;
  /** The shut pad the robot is waiting on, or -1. */
  private waitingPad = -1;
  private squashes = 0;
  private extraLifeGiven = false;
  private options: DebugDashOptions = { difficulty: DEFAULT_DIFFICULTY, maze: DEFAULT_MAZE };
  private pending: DebugDashOptions | undefined;
  private readonly senses: { -readonly [K in keyof BugSenses]: BugSenses[K] };

  constructor(
    private readonly rng: Rng,
    private readonly onEvent: (event: DebugDashEvent) => void = () => {},
  ) {
    this.bugs = [BugKind.beetle, BugKind.ant, BugKind.spider].map((kind) => new Bug(kind, this.maze.nests[kind]));
    this.senses = {
      tiles: this.tiles,
      robotCell: 0,
      patrol: this.maze.breakpoints,
      tuning: DIFFICULTY[this.options.difficulty],
      rng,
    };
    this.reset();
  }

  get isOver(): boolean {
    return this.phase === 'over';
  }

  get tuning(): DifficultyTuning {
    return this.senses.tuning;
  }

  get scoreDetail(): string {
    return `${DIFFICULTY_LABELS[this.options.difficulty]} ${MAZE_LABELS[this.options.maze]}`;
  }

  /** Takes effect on the next `reset()`, never mid-run. */
  configure(options: DebugDashOptions): void {
    this.pending = options;
  }

  reset(): void {
    this.options = this.pending ?? this.options;
    this.pending = undefined;
    this.senses.tuning = DIFFICULTY[this.options.difficulty];
    this.score = 0;
    this.lives = START_LIVES;
    this.level = 1;
    this.extraLifeGiven = false;
    this.startLevel();
  }

  /** Remembered until the robot reaches a cell where it can turn that way. */
  steer(direction: Direction): void {
    if (this.phase === 'playing') {
      this.wanted = direction;
    }
  }

  update(dtMs: number): void {
    let remaining = Math.min(dtMs, MAX_UPDATE_MS);
    while (remaining > 0 && !this.isOver) {
      const step = Math.min(remaining, MAX_STEP_MS);
      remaining -= step;
      this.step(step);
    }
  }

  /** Whether an active bug keeps the exit at `pad` shut. */
  isPadBlocked(pad: number): boolean {
    if (this.freezeMs > 0) {
      return false;
    }
    for (const bug of this.bugs) {
      if (bug.hatchMs <= 0 && gridDistance(bug.cell, pad) < PAD_CLEARANCE) {
        return true;
      }
    }
    return false;
  }

  private step(dtMs: number): void {
    if (this.phase !== 'playing') {
      this.phaseMs -= dtMs;
      if (this.phaseMs <= 0) {
        this.endPause();
      }
      return;
    }
    this.moveRobot(dtMs);
    if (this.touchBugs()) {
      return;
    }
    this.moveBugs(dtMs);
    if (this.touchBugs()) {
      return;
    }
    this.updateCoffee(dtMs);
    this.graceMs = Math.max(0, this.graceMs - dtMs);
    this.freezeMs = Math.max(0, this.freezeMs - dtMs);
    this.boostMs = Math.max(0, this.boostMs - dtMs);
  }

  private startLevel(): void {
    const first = DEBUG_DASH_MAZES.indexOf(this.options.maze);
    this.maze = getMaze(DEBUG_DASH_MAZES[(first + this.level - 1) % DEBUG_DASH_MAZES.length]);
    this.tiles.set(this.maze.tiles);
    this.fragmentsLeft = this.maze.fragments;
    this.senses.patrol = this.maze.breakpoints;
    this.startRound();
  }

  /** Puts everyone back at their starts; collected items stay collected. */
  private startRound(): void {
    this.phase = 'playing';
    this.phaseMs = 0;
    this.robot.cell = this.maze.start;
    this.robot.direction = Direction.right;
    this.robot.progress = 0;
    this.wanted = undefined;
    this.waitingPad = -1;
    for (const bug of this.bugs) {
      bug.place(this.maze.nests[bug.kind]);
    }
    this.freezeMs = 0;
    this.boostMs = 0;
    this.squashes = 0;
    this.graceMs = GRACE_MS;
    this.coffee = -1;
    this.coffeeMs = COFFEE.firstMs;
  }

  private endPause(): void {
    if (this.phase === 'cleared') {
      this.level++;
      this.startLevel();
    } else if (this.lives > 0) {
      this.startRound();
    } else {
      this.phase = 'over';
      this.onEvent('gameOver');
    }
  }

  private pause(phase: 'hit' | 'cleared', ms: number): void {
    this.phase = phase;
    this.phaseMs = ms;
  }

  private moveRobot(dtMs: number): void {
    const robot = this.robot;
    if (this.waitingPad >= 0) {
      if (robot.cell === this.waitingPad && robot.progress === 0) {
        this.usePad(robot.cell);
      } else {
        this.waitingPad = -1;
      }
    }
    if (robot.progress > 0 && this.wanted === opposite(robot.direction)) {
      robot.cell = neighbour(robot.cell, robot.direction);
      robot.direction = this.wanted;
      robot.progress = 1 - robot.progress;
    }
    if (robot.progress === 0 && !this.turnRobot()) {
      return;
    }
    const speed = ROBOT_SPEED * (this.boostMs > 0 ? COFFEE_SPEED_FACTOR : 1);
    robot.progress += (speed * dtMs) / 1000;
    if (robot.progress >= 1) {
      const extra = robot.progress - 1;
      robot.cell = neighbour(robot.cell, robot.direction);
      robot.progress = 0;
      this.enterCell();
      if (this.phase === 'playing' && this.turnRobot()) {
        robot.progress = extra;
      }
    }
  }

  /** Picks the robot's direction at a cell centre; false if it has to stop. */
  private turnRobot(): boolean {
    const { robot, wanted } = this;
    if (wanted === undefined) {
      return false;
    }
    if (this.isOpen(neighbour(robot.cell, wanted))) {
      robot.direction = wanted;
      return true;
    }
    return this.isOpen(neighbour(robot.cell, robot.direction));
  }

  private isOpen(cell: number): boolean {
    return this.tiles[cell] !== Tile.wall;
  }

  private enterCell(): void {
    const cell = this.robot.cell;
    const tile = this.tiles[cell];
    if (tile === Tile.fragment) {
      this.tiles[cell] = Tile.floor;
      this.fragmentsLeft--;
      this.onEvent('fragment');
      this.addScore(POINTS.fragment);
      if (this.fragmentsLeft === 0) {
        this.onEvent('clear');
        this.addScore(POINTS.clear * this.level);
        this.pause('cleared', CLEARED_MS);
      }
    } else if (tile === Tile.breakpoint) {
      this.tiles[cell] = Tile.floor;
      this.freezeMs = this.tuning.freezeMs;
      this.squashes = 0;
      this.onEvent('freeze');
      this.addScore(POINTS.breakpoint);
    } else if (cell === this.coffee) {
      this.coffee = -1;
      this.coffeeMs = COFFEE.everyMs;
      this.boostMs = COFFEE.boostMs;
      this.onEvent('coffee');
      this.addScore(POINTS.coffee);
    } else {
      this.usePad(cell);
    }
  }

  private usePad(cell: number): void {
    const [first, second] = this.maze.pads;
    if (cell !== first && cell !== second) {
      return;
    }
    const exit = cell === first ? second : first;
    if (this.isPadBlocked(exit)) {
      this.waitingPad = cell;
      return;
    }
    this.waitingPad = -1;
    this.robot.cell = exit;
    this.onEvent('pad');
  }

  private moveBugs(dtMs: number): void {
    this.senses.robotCell = this.robot.cell;
    const bonus = Math.min((this.level - 1) * BUG_SPEED_PER_LEVEL, MAX_BUG_SPEED_BONUS);
    const speed = Math.min(this.tuning.bugSpeed * (1 + bonus), MAX_BUG_SPEED);
    for (const bug of this.bugs) {
      if (bug.hatchMs > 0) {
        const crowded = gridDistance(this.robot.cell, bug.cell) < HATCH_CLEARANCE;
        bug.hatchMs = Math.max(crowded ? 1 : 0, bug.hatchMs - dtMs);
      } else if (this.freezeMs <= 0 && this.graceMs <= 0) {
        bug.move(dtMs, speed, this.senses);
      }
    }
  }

  /** Squashes frozen bugs in reach; returns true if an active bug hit the robot. */
  private touchBugs(): boolean {
    if (this.phase !== 'playing') {
      return true;
    }
    for (const bug of this.bugs) {
      if (bug.hatchMs > 0 || !this.touches(bug)) {
        continue;
      }
      if (this.freezeMs > 0) {
        const points = POINTS.squash[Math.min(this.squashes, POINTS.squash.length - 1)];
        this.squashes++;
        bug.layEgg(HATCH_MS);
        this.onEvent('squash');
        this.addScore(points);
      } else if (this.graceMs <= 0) {
        this.lives--;
        this.onEvent('hit');
        this.pause('hit', HIT_MS);
        return true;
      }
    }
    return false;
  }

  private touches(bug: Bug): boolean {
    const { robot } = this;
    return Math.abs(columnOf(robot) - columnOf(bug)) + Math.abs(rowOf(robot) - rowOf(bug)) < CONTACT_CELLS;
  }

  private updateCoffee(dtMs: number): void {
    this.coffeeMs -= dtMs;
    if (this.coffeeMs > 0) {
      return;
    }
    if (this.coffee >= 0) {
      this.coffee = -1;
      this.coffeeMs = COFFEE.everyMs;
    } else {
      const spots = this.maze.coffeeSpots;
      const pick = this.rng.int(0, spots.length - 1);
      // Coffee is collected on entering its cell, so it never appears under the robot.
      this.coffee = spots[pick] === this.robot.cell ? spots[(pick + 1) % spots.length] : spots[pick];
      this.coffeeMs = COFFEE.lifetimeMs;
    }
  }

  private addScore(points: number): void {
    this.score = Math.min(this.score + points, MAX_SCORE);
    if (!this.extraLifeGiven && this.score >= EXTRA_LIFE_SCORE) {
      this.extraLifeGiven = true;
      this.lives++;
      this.onEvent('extraLife');
    }
  }
}
