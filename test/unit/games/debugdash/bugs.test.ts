import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../src/webview/engine/Rng';
import { ANYWHERE, Bug, BugKind, type BugSenses, canSee, DistanceMap, pickCell, zoneOf, zoneToGuard } from '../../../../src/webview/games/debugdash/bugs';
import { COLS, DIFFICULTY } from '../../../../src/webview/games/debugdash/config';
import { getMaze, gridDistance, Tile } from '../../../../src/webview/games/debugdash/mazes';

const maze = getMaze('stack');
const at = (x: number, y: number) => y * COLS + x;

function senses(overrides: Partial<BugSenses> = {}): BugSenses {
  return {
    tiles: maze.tiles.slice(),
    robotCell: at(29, 13),
    patrol: maze.breakpoints,
    tuning: DIFFICULTY.normal,
    rng: createRng(1),
    ...overrides,
  };
}

function walk(bug: Bug, ms: number, world: BugSenses, until: () => boolean = () => false): void {
  for (let t = 0; t < ms && !until(); t += 10) {
    bug.move(10, 5, world);
  }
}

describe('distance map', () => {
  it('measures around walls, not through them', () => {
    const map = new DistanceMap();
    // (13,1) and (15,1) are two apart, with a wall between them.
    map.aim(maze.tiles, at(15, 1));
    expect(map.from(at(13, 1))).toBeGreaterThan(gridDistance(at(13, 1), at(15, 1)));
    expect(map.from(at(14, 1))).toBe(-1);
    expect(map.directionFrom(at(15, 1))).toBeUndefined();
  });
});

describe('canSee', () => {
  it('needs a straight, open line within range', () => {
    expect(canSee(maze.tiles, at(1, 5), at(8, 5), 9)).toBe(true);
    expect(canSee(maze.tiles, at(8, 5), at(1, 5), 9)).toBe(true);
    expect(canSee(maze.tiles, at(1, 5), at(11, 5), 9)).toBe(false);
    expect(canSee(maze.tiles, at(13, 1), at(15, 1), 9)).toBe(false);
    expect(canSee(maze.tiles, at(1, 5), at(1, 7), 9)).toBe(true);
    expect(canSee(maze.tiles, at(1, 1), at(1, 13), 20)).toBe(false);
    expect(canSee(maze.tiles, at(1, 5), at(2, 7), 9)).toBe(false);
  });
});

describe('beetle', () => {
  it('walks to the robot but stops to rest', () => {
    const bug = new Bug(BugKind.beetle, maze.nests[0]);
    const world = senses({ tuning: { ...DIFFICULTY.normal, walkMs: 1000, restMs: 500 } });
    walk(bug, 1000, world);
    expect(bug.resting(world.tuning)).toBe(true);
    const { cell, progress } = bug;
    walk(bug, 400, world);
    expect([bug.cell, bug.progress]).toEqual([cell, progress]);
    walk(bug, 30_000, world, () => bug.cell === world.robotCell);
    expect(bug.cell).toBe(world.robotCell);
  });
});

describe('ant', () => {
  it('marches between breakpoints while the robot is out of sight', () => {
    const bug = new Bug(BugKind.ant, maze.nests[1]);
    // Inside a wall, so the patrol never crosses it.
    const world = senses({ robotCell: at(14, 1), tuning: { ...DIFFICULTY.normal, sight: 0 } });
    for (const stop of maze.breakpoints) {
      walk(bug, 30_000, world, () => bug.cell === stop);
      expect(bug.cell).toBe(stop);
      expect(bug.chasing).toBe(false);
    }
  });

  it('chases on sight, checks where it last saw the robot, then gives up', () => {
    const bug = new Bug(BugKind.ant, at(1, 5));
    const world = { ...senses(), robotCell: at(6, 5) };
    walk(bug, 100, world);
    expect(bug.chasing).toBe(true);
    world.robotCell = at(14, 1);
    walk(bug, 5000, world, () => bug.cell === at(6, 5));
    expect(bug.cell).toBe(at(6, 5));
    walk(bug, 100, world);
    expect(bug.chasing).toBe(false);
  });
});

describe('spider', () => {
  const guarded = zoneOf(at(1, 1));
  const onlyIn = (zone: number) => maze.tiles.map((tile, cell) => (tile === Tile.fragment && zoneOf(cell) !== zone ? Tile.floor : tile));

  it('roams the zone with the most fragments', () => {
    const bug = new Bug(BugKind.spider, maze.nests[2]);
    const world = senses({ tiles: onlyIn(guarded), robotCell: at(29, 13), tuning: { ...DIFFICULTY.normal, sight: 0 } });
    walk(bug, 30_000, world, () => zoneOf(bug.cell) === guarded);
    const visited = new Set<number>();
    walk(bug, 20_000, world, () => visited.add(bug.cell) === undefined);
    expect([...visited].filter((cell) => zoneOf(cell) === guarded).length).toBeGreaterThan(10);
  });

  it('lunges at a robot it sees', () => {
    const bug = new Bug(BugKind.spider, at(1, 5));
    const world = senses({ robotCell: at(7, 5) });
    walk(bug, 3000, world, () => bug.cell === world.robotCell);
    expect(bug.cell).toBe(world.robotCell);
  });

  it('leaves its post when few fragments are left, so it cannot camp on the last one', () => {
    expect(zoneToGuard(onlyIn(guarded))).toBe(guarded);
    const tiles = onlyIn(-2);
    const last = at(3, 3);
    tiles[last] = Tile.fragment;
    expect(zoneToGuard(tiles)).toBe(ANYWHERE);
    const bug = new Bug(BugKind.spider, last);
    const world = senses({ tiles, robotCell: at(29, 13), tuning: { ...DIFFICULTY.normal, sight: 0 } });
    const zones = new Set<number>();
    walk(bug, 120_000, world, () => zones.add(zoneOf(bug.cell)) === undefined);
    expect(zones.size).toBeGreaterThan(3);
  });

  it('picks only open cells of the zone', () => {
    const rng = createRng(3);
    for (let i = 0; i < 50; i++) {
      const cell = pickCell(maze.tiles, guarded, rng);
      expect(maze.tiles[cell]).not.toBe(Tile.wall);
      expect(zoneOf(cell)).toBe(guarded);
    }
  });
});
