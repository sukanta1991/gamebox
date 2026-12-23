import { CELLS, COLS, ROWS } from './config';
import type { DebugDashMaze } from './manifest';

export const Tile = { floor: 0, wall: 1, fragment: 2, breakpoint: 3 } as const;
export type Tile = (typeof Tile)[keyof typeof Tile];

export const Direction = { up: 0, right: 1, down: 2, left: 3 } as const;
export type Direction = (typeof Direction)[keyof typeof Direction];

export const DIRECTIONS: readonly Direction[] = [Direction.up, Direction.right, Direction.down, Direction.left];
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export const BUG_COUNT = 3;

export interface Maze {
  /** A `Tile` per cell, row-major, as the maze starts. */
  readonly tiles: Uint8Array;
  /** Number of code fragments to collect. */
  readonly fragments: number;
  readonly start: number;
  /** One nest per bug, in `BugKind` order. */
  readonly nests: readonly number[];
  readonly breakpoints: readonly number[];
  readonly coffeeSpots: readonly number[];
  /** The two linked goto pads. */
  readonly pads: readonly [number, number];
}

/** `#` wall, `.` fragment, `B` breakpoint, `R` robot start, `1`-`3` nests, `P` goto pads, `C` coffee spots. */
export const MAZE_ROWS: Readonly<Record<DebugDashMaze, readonly string[]>> = {
  stack: [
    '###############################',
    '#2............#..............1#',
    '#.#####.#####.#.#####.#######.#',
    '#......B#...........#......P..#',
    '#####.#.#.#######.#.#####.#####',
    '#..............C.........B....#',
    '#.#######.#####.#######.#####.#',
    '#P..........#...........#.....#',
    '#####.#####.#.#####.###.#.#####',
    '#............C...............3#',
    '#.#####.#############.#######.#',
    '#....B..........#.............#',
    '#.#########.###.#.#######.###.#',
    '#..............R.......B......#',
    '###############################',
  ],
  loop: [
    '###############################',
    '#2...............B...........3#',
    '#.#####.#########.#######.###.#',
    '#.#B........................#.#',
    '#.#.#######.#########.#####.#.#',
    '#.#....................P..#...#',
    '#.#.#.###.###########.###.#.#.#',
    '#...#..........R.....C....#.#.#',
    '#.#.#.#########.#########.#.#.#',
    '#.#.#....C..................#.#',
    '#.#.#####.#########.#######.#.#',
    '#P#........................B#.#',
    '#.###.#######.#########.#####.#',
    '#............B...............1#',
    '###############################',
  ],
  branch: [
    '###############################',
    '#P.........B###..............2#',
    '#.###.#####.###.#####.###.###.#',
    '#.....#####.....#####....B###.#',
    '#.###.#####.###.#####.###.###.#',
    '#.###.......###C......###.###.#',
    '#.#####.###.###.#####.###.###.#',
    '#..R..........................#',
    '#.#######.###.###.###.###.###.#',
    '#.###.....###.###.....###.....#',
    '#.###.###.###.###.###.#######.#',
    '#.....###.###....C###B....###P#',
    '#.###.###.###.###.###.###.###.#',
    '#....B.......3###............1#',
    '###############################',
  ],
};

/** The neighbouring cell. Safe from any open cell, because `parseMaze` requires a closed outer wall. */
export function neighbour(cell: number, direction: Direction): number {
  return cell + DX[direction] + DY[direction] * COLS;
}

export function opposite(direction: Direction): Direction {
  return ((direction + 2) % 4) as Direction;
}

/** Steps between two cells ignoring walls. */
export function gridDistance(a: number, b: number): number {
  return Math.abs((a % COLS) - (b % COLS)) + Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS));
}

export function parseMaze(rows: readonly string[]): Maze {
  if (rows.length !== ROWS || rows.some((row) => row.length !== COLS)) {
    throw new Error(`Maze must be ${COLS}x${ROWS}`);
  }
  const text = rows.join('');
  const tiles = new Uint8Array(CELLS);
  const marks = new Map<string, number[]>();
  for (let cell = 0; cell < CELLS; cell++) {
    const char = text[cell];
    if (!'#.BR123PC'.includes(char)) {
      throw new Error(`Unknown maze character "${char}"`);
    }
    const x = cell % COLS;
    const onEdge = x === 0 || x === COLS - 1 || cell < COLS || cell >= CELLS - COLS;
    if (onEdge && char !== '#') {
      throw new Error('Maze must have a closed outer wall');
    }
    tiles[cell] = tileFor(char);
    marks.set(char, [...(marks.get(char) ?? []), cell]);
  }
  const cellsOf = (char: string) => marks.get(char) ?? [];
  const nests = [...cellsOf('1'), ...cellsOf('2'), ...cellsOf('3')];
  const starts = cellsOf('R');
  const pads = cellsOf('P');
  if (starts.length !== 1 || pads.length !== 2 || nests.length !== BUG_COUNT || new Set(nests.map((cell) => text[cell])).size !== BUG_COUNT) {
    throw new Error('Maze needs one start, two goto pads and one nest per bug');
  }
  if (cellsOf('B').length === 0 || cellsOf('C').length < 2) {
    throw new Error('Maze needs a breakpoint and two coffee spots');
  }
  return {
    tiles,
    fragments: cellsOf('.').length,
    start: starts[0],
    nests,
    breakpoints: cellsOf('B'),
    coffeeSpots: cellsOf('C'),
    pads: [pads[0], pads[1]],
  };
}

function tileFor(char: string): Tile {
  switch (char) {
    case '#':
      return Tile.wall;
    case '.':
      return Tile.fragment;
    case 'B':
      return Tile.breakpoint;
    default:
      return Tile.floor;
  }
}

const cache = new Map<DebugDashMaze, Maze>();

export function getMaze(id: DebugDashMaze): Maze {
  let maze = cache.get(id);
  if (!maze) {
    maze = parseMaze(MAZE_ROWS[id]);
    cache.set(id, maze);
  }
  return maze;
}
