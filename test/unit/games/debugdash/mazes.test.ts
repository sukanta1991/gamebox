import { describe, expect, it } from 'vitest';
import { DistanceMap } from '../../../../src/webview/games/debugdash/bugs';
import { CELLS, HATCH_CLEARANCE, PAD_CLEARANCE } from '../../../../src/webview/games/debugdash/config';
import { DEBUG_DASH_MAZES } from '../../../../src/webview/games/debugdash/manifest';
import { DIRECTIONS, getMaze, gridDistance, MAZE_ROWS, neighbour, parseMaze, Tile } from '../../../../src/webview/games/debugdash/mazes';

describe('debug dash mazes', () => {
  it.each(DEBUG_DASH_MAZES)('every open cell of %s is reachable without pads and none is a dead end', (id) => {
    const { tiles, start } = getMaze(id);
    const map = new DistanceMap();
    map.aim(tiles, start);
    for (let cell = 0; cell < CELLS; cell++) {
      if (tiles[cell] !== Tile.wall) {
        expect(map.from(cell), `cell ${cell}`).toBeGreaterThanOrEqual(0);
        const exits = DIRECTIONS.filter((direction) => tiles[neighbour(cell, direction)] !== Tile.wall);
        expect(exits.length, `exits of ${cell}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it.each(DEBUG_DASH_MAZES)('%s starts the robot and the pads clear of every nest', (id) => {
    const { start, nests, pads } = getMaze(id);
    for (const nest of nests) {
      expect(gridDistance(start, nest)).toBeGreaterThan(HATCH_CLEARANCE);
      for (const pad of pads) {
        expect(gridDistance(pad, nest)).toBeGreaterThanOrEqual(PAD_CLEARANCE - 1);
      }
    }
  });

  it('rejects malformed mazes', () => {
    const valid = MAZE_ROWS.stack;
    const swap = (from: string, to: string) => valid.map((row) => row.replaceAll(from, to));
    expect(() => parseMaze(valid.slice(1))).toThrow(/31x15/);
    expect(() => parseMaze(valid.map((row) => row.slice(1)))).toThrow(/31x15/);
    expect(() => parseMaze(swap('B', 'x'))).toThrow(/character/);
    expect(() => parseMaze(valid.map((row, y) => (y === 5 ? `.${row.slice(1)}` : row)))).toThrow(/outer wall/);
    for (const mark of ['R', 'P', '1']) {
      expect(() => parseMaze(swap(mark, '.')), mark).toThrow(/one start/);
    }
    expect(() => parseMaze(swap('2', '1'))).toThrow(/one nest per bug/);
    expect(() => parseMaze(swap('B', '.'))).toThrow(/breakpoint/);
    expect(() => parseMaze(swap('C', '.'))).toThrow(/coffee/);
  });
});
