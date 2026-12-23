import type { Rng } from '../../engine/Rng';
import { ANT_CHASE_FACTOR, CELLS, COLS, type DifficultyTuning, MAX_BUG_SPEED, ROWS, SPIDER_ROAM_FRAGMENTS, SPIDER_SPEED_FACTOR } from './config';
import { Direction, DIRECTIONS, neighbour, Tile } from './mazes';

export const BugKind = { beetle: 0, ant: 1, spider: 2 } as const;
export type BugKind = (typeof BugKind)[keyof typeof BugKind];

const ZONE_COLS = 3;
const ZONE_ROWS = 2;
const ZONES = ZONE_COLS * ZONE_ROWS;
/** Stands for the whole maze instead of one zone. */
export const ANYWHERE = -1;
const zoneCounts = new Uint16Array(ZONES);

/** What a bug can sense when it chooses where to go. */
export interface BugSenses {
  readonly tiles: Uint8Array;
  readonly robotCell: number;
  /** Cells the ant marches between. */
  readonly patrol: readonly number[];
  readonly tuning: DifficultyTuning;
  readonly rng: Rng;
}

/** Walking distance from every open cell to one target; buffers are reused and each cell is visited once. */
export class DistanceMap {
  private readonly distances = new Int16Array(CELLS);
  private readonly queue = new Int16Array(CELLS);
  private target = -1;

  /** Forgets the target; call when the maze changes. */
  clear(): void {
    this.target = -1;
  }

  aim(tiles: Uint8Array, target: number): void {
    if (target === this.target) {
      return;
    }
    this.target = target;
    this.distances.fill(-1);
    this.distances[target] = 0;
    this.queue[0] = target;
    let end = 1;
    for (let i = 0; i < end; i++) {
      const cell = this.queue[i];
      for (const direction of DIRECTIONS) {
        const next = neighbour(cell, direction);
        if (tiles[next] !== Tile.wall && this.distances[next] < 0) {
          this.distances[next] = this.distances[cell] + 1;
          this.queue[end++] = next;
        }
      }
    }
  }

  /** Steps to the target, or -1 if it cannot be reached. */
  from(cell: number): number {
    return this.distances[cell];
  }

  /** The direction of a shortest path from `cell`, or `undefined` at the target. */
  directionFrom(cell: number): Direction | undefined {
    for (const direction of DIRECTIONS) {
      const distance = this.distances[neighbour(cell, direction)];
      if (distance >= 0 && distance < this.distances[cell]) {
        return direction;
      }
    }
    return undefined;
  }
}

/** True if `to` is at most `range` cells from `from` along one row or column with no wall between them. */
export function canSee(tiles: Uint8Array, from: number, to: number, range: number): boolean {
  if (from === to) {
    return true;
  }
  const sameRow = Math.floor(from / COLS) === Math.floor(to / COLS);
  const sameColumn = from % COLS === to % COLS;
  if (!sameRow && !sameColumn) {
    return false;
  }
  const step = Math.sign(to - from) * (sameRow ? 1 : COLS);
  const distance = (to - from) / step;
  if (distance > range) {
    return false;
  }
  for (let cell = from + step; cell !== to; cell += step) {
    if (tiles[cell] === Tile.wall) {
      return false;
    }
  }
  return true;
}

export function zoneOf(cell: number): number {
  const column = Math.floor(((cell % COLS) * ZONE_COLS) / COLS);
  const row = Math.floor((Math.floor(cell / COLS) * ZONE_ROWS) / ROWS);
  return row * ZONE_COLS + column;
}

/** The zone with the most fragments left (the first one wins a tie), or `ANYWHERE` once few are left in total. */
export function zoneToGuard(tiles: Uint8Array): number {
  zoneCounts.fill(0);
  let total = 0;
  for (let cell = 0; cell < CELLS; cell++) {
    if (tiles[cell] === Tile.fragment) {
      zoneCounts[zoneOf(cell)]++;
      total++;
    }
  }
  if (total <= SPIDER_ROAM_FRAGMENTS) {
    return ANYWHERE;
  }
  let best = 0;
  for (let zone = 1; zone < ZONES; zone++) {
    if (zoneCounts[zone] > zoneCounts[best]) {
      best = zone;
    }
  }
  return best;
}

function isInZone(cell: number, zone: number): boolean {
  return zone === ANYWHERE || zoneOf(cell) === zone;
}

/** A random open cell in `zone`. */
export function pickCell(tiles: Uint8Array, zone: number, rng: Rng): number {
  let seen = 0;
  let picked = -1;
  for (let cell = 0; cell < CELLS; cell++) {
    if (tiles[cell] !== Tile.wall && isInZone(cell, zone) && rng.int(0, seen++) === 0) {
      picked = cell;
    }
  }
  return picked;
}

export class Bug {
  cell: number;
  direction: Direction = Direction.left;
  /** Fraction of the way to the next cell in `direction`. */
  progress = 0;
  /** Time until the egg hatches; 0 while the bug is out. */
  hatchMs = 0;
  /** True while the ant is after the robot. */
  chasing = false;

  private walkedMs = 0;
  private patrolIndex = 0;
  private goal = -1;
  private readonly map = new DistanceMap();

  constructor(
    readonly kind: BugKind,
    private nest: number,
  ) {
    this.cell = nest;
  }

  /** Puts the bug in its nest, as an egg if `hatchMs` is positive. */
  place(nest: number, hatchMs = 0): void {
    this.nest = nest;
    this.cell = nest;
    this.progress = 0;
    this.hatchMs = hatchMs;
    this.chasing = false;
    this.walkedMs = 0;
    this.patrolIndex = 0;
    this.goal = -1;
    this.map.clear();
  }

  layEgg(hatchMs: number): void {
    this.place(this.nest, hatchMs);
  }

  resting(tuning: DifficultyTuning): boolean {
    return this.kind === BugKind.beetle && this.walkedMs >= tuning.walkMs;
  }

  /** `baseSpeed` is in cells per second. */
  move(dtMs: number, baseSpeed: number, senses: BugSenses): void {
    const { tuning } = senses;
    this.walkedMs = (this.walkedMs + dtMs) % (tuning.walkMs + tuning.restMs);
    if (this.resting(tuning) || (this.progress === 0 && !this.choose(senses))) {
      return;
    }
    this.progress += (this.speed(baseSpeed) * dtMs) / 1000;
    if (this.progress >= 1) {
      const extra = this.progress - 1;
      this.cell = neighbour(this.cell, this.direction);
      this.progress = this.choose(senses) ? extra : 0;
    }
  }

  private speed(base: number): number {
    if (this.kind === BugKind.spider) {
      return base * SPIDER_SPEED_FACTOR;
    }
    return this.chasing ? Math.min(base * ANT_CHASE_FACTOR, MAX_BUG_SPEED) : base;
  }

  /** Picks the next direction at a cell centre; false if the bug should wait. */
  private choose(senses: BugSenses): boolean {
    this.map.aim(senses.tiles, this.nextGoal(senses));
    const direction = this.map.directionFrom(this.cell);
    if (direction === undefined) {
      return false;
    }
    this.direction = direction;
    return true;
  }

  private nextGoal(senses: BugSenses): number {
    switch (this.kind) {
      case BugKind.beetle:
        return senses.robotCell;
      case BugKind.ant:
        return this.antGoal(senses);
      case BugKind.spider:
        return this.spiderGoal(senses);
    }
  }

  /** Chases on sight and runs to where it last saw the robot before going back to its patrol. */
  private antGoal({ tiles, robotCell, patrol, tuning }: BugSenses): number {
    if (canSee(tiles, this.cell, robotCell, tuning.sight)) {
      this.chasing = true;
      this.goal = robotCell;
      return robotCell;
    }
    if (this.chasing && this.cell !== this.goal) {
      return this.goal;
    }
    this.chasing = false;
    if (this.cell === patrol[this.patrolIndex]) {
      this.patrolIndex = (this.patrolIndex + 1) % patrol.length;
    }
    return patrol[this.patrolIndex];
  }

  /** Roams the zone with the most fragments and lunges at a robot it sees. */
  private spiderGoal({ tiles, robotCell, tuning, rng }: BugSenses): number {
    if (canSee(tiles, this.cell, robotCell, tuning.sight)) {
      this.goal = -1;
      return robotCell;
    }
    const zone = zoneToGuard(tiles);
    if (this.goal < 0 || this.cell === this.goal || !isInZone(this.goal, zone)) {
      this.goal = pickCell(tiles, zone, rng);
    }
    return this.goal;
  }
}
