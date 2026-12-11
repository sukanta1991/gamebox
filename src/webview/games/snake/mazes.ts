import { CELLS, COLS, ROWS } from './config';
import type { SnakeMaze } from './manifest';

export const EMPTY = 0;
export const WALL = 1;

export interface Maze {
  /** `WALL` or `EMPTY` per cell, row-major. */
  readonly walls: Uint8Array;
  /** Cell of the snake's head at the start; the body extends to its left. */
  readonly start: number;
}

/** `#` wall, `.` free, `S` head start (free). Edges wrap, so gaps in a border lead to the opposite side. */
export const MAZE_ROWS: Readonly<Record<SnakeMaze, readonly string[]>> = {
  none: [
    '....................',
    '....................',
    '....................',
    '....................',
    '......S.............',
    '....................',
    '....................',
    '....................',
    '....................',
  ],
  box: [
    '####################',
    '#..................#',
    '#..................#',
    '#..................#',
    '#.....S............#',
    '#..................#',
    '#..................#',
    '#..................#',
    '####################',
  ],
  tunnel: [
    '#######......#######',
    '#..................#',
    '#..................#',
    '....................',
    '......S.............',
    '....................',
    '#..................#',
    '#..................#',
    '#######......#######',
  ],
  mill: [
    '....................',
    '..######......#.....',
    '..............#.....',
    '..............#.....',
    '......S.............',
    '.....#..............',
    '.....#..............',
    '.....#......######..',
    '....................',
  ],
  rails: [
    '....................',
    '....................',
    '...##############...',
    '....................',
    '......S.............',
    '....................',
    '...##############...',
    '....................',
    '....................',
  ],
  apartment: [
    '##########.#########',
    '#........#.........#',
    '#........#.........#',
    '#####.........######',
    '......S.............',
    '#####.........######',
    '#........#.........#',
    '#........#.........#',
    '##########.#########',
  ],
};

export function parseMaze(rows: readonly string[]): Maze {
  if (rows.length !== ROWS || rows.some((row) => row.length !== COLS)) {
    throw new Error(`Maze must be ${COLS}x${ROWS}`);
  }
  const walls = new Uint8Array(CELLS);
  let start = -1;
  rows.forEach((row, y) => {
    for (let x = 0; x < COLS; x++) {
      const char = row[x];
      const cell = y * COLS + x;
      if (char === '#') {
        walls[cell] = WALL;
      } else if (char === 'S') {
        start = cell;
      } else if (char !== '.') {
        throw new Error(`Unknown maze character "${char}"`);
      }
    }
  });
  if (start < 0) {
    throw new Error('Maze has no start cell');
  }
  return { walls, start };
}

const cache = new Map<SnakeMaze, Maze>();

export function getMaze(id: SnakeMaze): Maze {
  let maze = cache.get(id);
  if (!maze) {
    maze = parseMaze(MAZE_ROWS[id]);
    cache.set(id, maze);
  }
  return maze;
}
