import { describe, expect, it } from 'vitest';
import { CELLS, COLS, ROWS, START_LENGTH } from '../../../../src/webview/games/snake/config';
import { SNAKE_MAZES } from '../../../../src/webview/games/snake/manifest';
import { EMPTY, getMaze, MAZE_ROWS, parseMaze } from '../../../../src/webview/games/snake/mazes';
import { Direction, stepCell } from '../../../../src/webview/games/snake/World';

const DIRECTIONS = [Direction.up, Direction.right, Direction.down, Direction.left] as const;

describe('mazes', () => {
  it.each(SNAKE_MAZES)('%s is exactly COLS x ROWS', (maze) => {
    const rows = MAZE_ROWS[maze];
    expect(rows).toHaveLength(ROWS);
    for (const row of rows) {
      expect(row).toHaveLength(COLS);
    }
  });

  it.each(SNAKE_MAZES)('%s has a free start and room to move', (maze) => {
    const { walls, start } = getMaze(maze);
    let cell = start;
    for (let i = 0; i < START_LENGTH; i++) {
      expect(walls[cell]).toBe(EMPTY);
      cell = stepCell(cell, Direction.left);
    }
    cell = start;
    for (let i = 0; i < 3; i++) {
      cell = stepCell(cell, Direction.right);
      expect(walls[cell]).toBe(EMPTY);
    }
  });

  it.each(SNAKE_MAZES)('every free cell of %s is reachable, counting wrap-around', (maze) => {
    const { walls, start } = getMaze(maze);
    const seen = new Uint8Array(CELLS);
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const cell = stack.pop() as number;
      for (const direction of DIRECTIONS) {
        const next = stepCell(cell, direction);
        if (!seen[next] && walls[next] === EMPTY) {
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    for (let cell = 0; cell < CELLS; cell++) {
      if (walls[cell] === EMPTY) {
        expect(seen[cell], `cell ${cell}`).toBe(1);
      }
    }
  });

  it('rejects malformed mazes', () => {
    const valid = [...MAZE_ROWS.none];
    expect(() => parseMaze(valid.slice(1))).toThrow();
    expect(() => parseMaze(valid.map((row) => row.slice(1)))).toThrow();
    expect(() => parseMaze(valid.map((row) => row.replace('S', '.')))).toThrow(/start/);
    expect(() => parseMaze(valid.map((row, y) => (y === 0 ? `x${row.slice(1)}` : row)))).toThrow(/character/);
  });

  it('caches parsed mazes', () => {
    expect(getMaze('box')).toBe(getMaze('box'));
  });
});
