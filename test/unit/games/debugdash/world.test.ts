import { describe, expect, it } from 'vitest';
import { MAX_SCORE } from '../../../../src/shared/scoring';
import { createRng } from '../../../../src/webview/engine/Rng';
import { DistanceMap } from '../../../../src/webview/games/debugdash/bugs';
import {
  CELLS,
  CLEARED_MS,
  COFFEE,
  COLS,
  EXTRA_LIFE_SCORE,
  GRACE_MS,
  HATCH_MS,
  HIT_MS,
  POINTS,
  START_LIVES,
} from '../../../../src/webview/games/debugdash/config';
import { DEBUG_DASH_DIFFICULTIES, DEBUG_DASH_MAZES, type DebugDashOptions } from '../../../../src/webview/games/debugdash/manifest';
import { Direction, DIRECTIONS, getMaze, gridDistance, neighbour, opposite, Tile } from '../../../../src/webview/games/debugdash/mazes';
import { type DebugDashEvent, DebugDashWorld } from '../../../../src/webview/games/debugdash/World';

const at = (x: number, y: number) => y * COLS + x;

function setup(options: Partial<DebugDashOptions> = {}, seed = 1) {
  const events: DebugDashEvent[] = [];
  const world = new DebugDashWorld(createRng(seed), (event) => events.push(event));
  world.configure({ difficulty: 'normal', maze: 'stack', ...options });
  world.reset();
  return { world, events };
}

function run(world: DebugDashWorld, ms: number, until: () => boolean = () => false): void {
  for (let t = 0; t < ms && !until(); t += 10) {
    world.update(10);
  }
}

/** Keeps the bugs out of play. */
function hideBugs(world: DebugDashWorld): void {
  for (const bug of world.bugs) {
    bug.layEgg(1e9);
  }
}

/** Puts the robot at a cell centre and an active bug at another. */
function face(world: DebugDashWorld, robotCell: number, bugCell: number): void {
  hideBugs(world);
  world.graceMs = 0;
  world.robot.cell = robotCell;
  world.robot.progress = 0;
  world.bugs[0].place(bugCell);
}

function leaveOnly(world: DebugDashWorld, cell: number): void {
  world.tiles.forEach((tile, i) => {
    if (tile === Tile.fragment && i !== cell) {
      world.tiles[i] = Tile.floor;
    }
  });
  world.tiles[cell] = Tile.fragment;
  world.fragmentsLeft = 1;
}

describe('robot', () => {
  it('waits for the first key, then collects fragments', () => {
    const { world, events } = setup();
    hideBugs(world);
    const { cell } = world.robot;
    run(world, 500);
    expect(world.robot.cell).toBe(cell);
    world.steer(Direction.left);
    run(world, 200);
    expect(world.robot.cell).toBe(cell - 1);
    expect(world.score).toBe(POINTS.fragment);
    expect(world.tiles[cell - 1]).toBe(Tile.floor);
    expect(events).toEqual(['fragment']);
  });

  it('remembers an early turn until it can be made', () => {
    const { world } = setup();
    hideBugs(world);
    world.robot.cell = at(3, 5);
    world.steer(Direction.right);
    run(world, 50);
    world.steer(Direction.down);
    run(world, 3000, () => world.robot.cell === at(9, 7));
    expect(world.robot.cell).toBe(at(9, 7));
  });

  it('reverses between cells without jumping, and stops at walls', () => {
    const { world } = setup();
    hideBugs(world);
    world.robot.cell = at(3, 5);
    world.steer(Direction.right);
    run(world, 50);
    const x = 3 + world.robot.progress;
    world.steer(Direction.left);
    world.update(10);
    expect(world.robot.cell - at(0, 5) - world.robot.progress).toBeCloseTo(x - 0.06);
    run(world, 2000);
    expect([world.robot.cell, world.robot.progress]).toEqual([at(1, 5), 0]);
  });
});

describe('goto pads', () => {
  const [first, second] = getMaze('stack').pads;

  it('carries the robot to the other pad and back', () => {
    const { world, events } = setup();
    hideBugs(world);
    world.robot.cell = first + 1;
    world.steer(Direction.left);
    run(world, 1000, () => events.includes('pad'));
    expect(gridDistance(world.robot.cell, second)).toBeLessThanOrEqual(1);
  });

  it('stays shut while an active bug is near the exit, but not a frozen one', () => {
    const { world, events } = setup();
    face(world, first + 1, second);
    world.steer(Direction.left);
    run(world, 250);
    expect(events).not.toContain('pad');
    expect(world.robot.cell).toBe(first);

    face(world, first + 1, second);
    world.freezeMs = 5000;
    run(world, 250, () => events.includes('pad'));
    expect(events).toContain('pad');
  });
});

describe('waiting on a shut goto pad', () => {
  // The wall stops the robot on this pad; the other one is in the middle of a corridor.
  const [exit, pad] = getMaze('stack').pads;

  it('carries the robot once the exit clears, and only once', () => {
    const { world, events } = setup();
    face(world, pad + 1, exit);
    world.steer(Direction.left);
    run(world, 250);
    expect(world.robot.cell).toBe(pad);
    hideBugs(world);
    run(world, 20);
    expect(events.filter((event) => event === 'pad')).toHaveLength(1);
    run(world, 100);
    expect(events.filter((event) => event === 'pad')).toHaveLength(1);
    expect(gridDistance(world.robot.cell, exit)).toBeLessThanOrEqual(1);
  });

  it('forgets the pad when the robot drives off', () => {
    const { world, events } = setup();
    face(world, pad + 1, exit);
    world.steer(Direction.left);
    run(world, 250);
    world.steer(Direction.right);
    run(world, 100);
    hideBugs(world);
    run(world, 1000);
    expect(events).not.toContain('pad');
  });
});

describe('breakpoints', () => {
  it('freezes bugs, pays a growing squash chain, and hatches bugs later', () => {
    const { world, events } = setup();
    world.graceMs = 0;
    world.robot.cell = at(8, 5);
    world.robot.progress = 0;
    world.tiles.fill(Tile.floor, at(9, 5), at(20, 5));
    world.tiles[at(9, 5)] = Tile.breakpoint;
    world.bugs.forEach((bug, i) => bug.place(at(12 + i, 5)));
    world.steer(Direction.right);
    run(world, 200);
    expect(world.freezeMs).toBeGreaterThan(0);
    expect(world.bugs.map((bug) => bug.cell)).toEqual([at(12, 5), at(13, 5), at(14, 5)]);
    run(world, 1000);
    expect(events).toEqual(['freeze', 'squash', 'squash', 'squash']);
    expect(world.score).toBe(POINTS.breakpoint + 100 + 200 + 300);
    expect(world.lives).toBe(START_LIVES);
    run(world, HATCH_MS, () => world.bugs.every((bug) => bug.hatchMs === 0));
    expect(world.bugs.every((bug) => bug.hatchMs === 0)).toBe(true);
  });

  it('is safe right up to the end of a freeze, then dangerous again', () => {
    const { world, events } = setup();
    face(world, at(3, 5), at(3, 5));
    world.freezeMs = 1;
    world.update(10);
    expect(events).toEqual(['squash']);

    face(world, at(3, 5), at(4, 5));
    world.freezeMs = 1;
    run(world, 500);
    expect(events).toEqual(['squash', 'hit']);
  });

  it('collecting a breakpoint on contact squashes the bug instead of costing a life', () => {
    const { world, events } = setup();
    face(world, at(4, 5), at(6, 5));
    world.tiles[at(5, 5)] = Tile.breakpoint;
    world.robot.direction = Direction.right;
    world.robot.progress = 0.95;
    world.bugs[0].cell = at(5, 5);
    world.freezeMs = 0;
    world.steer(Direction.right);
    world.update(20);
    expect(events).toEqual(['freeze', 'squash']);
  });

  it('keeps an egg closed while the robot stands next to it', () => {
    const { world } = setup();
    hideBugs(world);
    const [bug] = world.bugs;
    bug.layEgg(100);
    world.robot.cell = bug.cell - 1;
    run(world, 1000);
    expect(bug.hatchMs).toBeGreaterThan(0);
    world.robot.cell = at(3, 13);
    run(world, 50);
    expect(bug.hatchMs).toBe(0);
  });
});

describe('coffee', () => {
  it('appears, boosts the robot when collected, and otherwise goes away', () => {
    const { world, events } = setup();
    hideBugs(world);
    run(world, COFFEE.firstMs);
    expect(world.maze.coffeeSpots).toContain(world.coffee);
    world.robot.cell = world.coffee - 1;
    world.steer(Direction.right);
    run(world, 200);
    expect(events).toEqual(['coffee']);
    expect(world.score).toBe(POINTS.coffee);
    expect(world.boostMs).toBeGreaterThan(0);
    expect(world.coffee).toBe(-1);

    world.coffeeMs = 1;
    world.update(10);
    expect(world.coffee).toBeGreaterThanOrEqual(0);
    world.robot.cell = at(3, 13);
    run(world, COFFEE.lifetimeMs);
    expect(world.coffee).toBe(-1);
  });
});

describe('coffee spots', () => {
  it.each(DEBUG_DASH_MAZES)('never appears under the robot in %s', (maze) => {
    for (const spot of getMaze(maze).coffeeSpots) {
      for (let seed = 0; seed < 10; seed++) {
        const { world } = setup({ maze }, seed);
        hideBugs(world);
        world.robot.cell = spot;
        world.coffeeMs = 1;
        world.update(10);
        expect(world.coffee).toBeGreaterThanOrEqual(0);
        expect(world.coffee).not.toBe(spot);
      }
    }
  });
});

describe('lives', () => {
  it('losing a life resets positions but keeps progress, and the restart is safe', () => {
    const { world, events } = setup();
    world.tiles[at(1, 5)] = Tile.floor;
    world.fragmentsLeft--;
    const left = world.fragmentsLeft;
    face(world, at(3, 5), at(3, 5));
    world.update(10);
    expect(events).toEqual(['hit']);
    expect(world.lives).toBe(START_LIVES - 1);
    run(world, HIT_MS);
    expect(world.phase).toBe('playing');
    expect(world.robot.cell).toBe(world.maze.start);
    expect(world.bugs.map((bug) => bug.cell)).toEqual(world.maze.nests);
    expect(world.fragmentsLeft).toBe(left);
    expect(world.tiles[at(1, 5)]).toBe(Tile.floor);

    world.bugs[0].place(world.robot.cell);
    run(world, GRACE_MS - 100);
    expect(world.lives).toBe(START_LIVES - 1);
  });

  it('robot and bug cannot swap places through each other', () => {
    for (let offset = 0; offset < 1; offset += 0.05) {
      const { world, events } = setup({ difficulty: 'hard' });
      face(world, at(3, 5), at(8, 5));
      world.bugs[0].direction = Direction.left;
      world.bugs[0].progress = offset;
      world.steer(Direction.right);
      for (let i = 0; i < 10; i++) {
        world.update(250);
      }
      expect(events, `offset ${offset}`).toContain('hit');
    }
  });

  it('ends the run once when the last life is lost', () => {
    const { world, events } = setup();
    world.lives = 1;
    face(world, at(3, 5), at(3, 5));
    run(world, HIT_MS + 2000);
    expect(world.isOver).toBe(true);
    expect(events).toEqual(['hit', 'gameOver']);
  });

  it('gives one extra life, even when it is earned on the last one', () => {
    const { world, events } = setup();
    world.lives = 1;
    world.score = EXTRA_LIFE_SCORE - POINTS.fragment;
    face(world, at(4, 5), at(5, 5));
    world.tiles[at(5, 5)] = Tile.fragment;
    world.robot.direction = Direction.right;
    world.robot.progress = 0.99;
    world.steer(Direction.right);
    world.update(10);
    expect(events).toEqual(['fragment', 'extraLife', 'hit']);
    run(world, HIT_MS + 100);
    expect(world.isOver).toBe(false);
    world.score = EXTRA_LIFE_SCORE * 3;
    hideBugs(world);
    world.steer(Direction.left);
    run(world, 1000);
    expect(events.filter((event) => event === 'extraLife')).toHaveLength(1);
  });
});

describe('levels', () => {
  it('clearing the maze on contact with a bug counts as a clear', () => {
    const { world, events } = setup();
    face(world, at(4, 5), at(5, 5));
    leaveOnly(world, at(5, 5));
    world.robot.direction = Direction.right;
    world.robot.progress = 0.99;
    world.steer(Direction.right);
    world.update(10);
    expect(events).toEqual(['fragment', 'clear']);
    expect(world.lives).toBe(START_LIVES);
    expect(world.score).toBe(POINTS.fragment + POINTS.clear);
  });

  it('continues through the other mazes from the chosen one', () => {
    const { world } = setup({ maze: 'loop' });
    const seen = [world.maze];
    for (let i = 0; i < 3; i++) {
      hideBugs(world);
      const next = DIRECTIONS.find((d) => world.tiles[neighbour(world.robot.cell, d)] !== Tile.wall) as Direction;
      leaveOnly(world, neighbour(world.robot.cell, next));
      world.steer(next);
      run(world, 300, () => world.phase === 'cleared');
      run(world, CLEARED_MS);
      expect(world.level).toBe(i + 2);
      expect(world.fragmentsLeft).toBe(world.maze.fragments);
      seen.push(world.maze);
    }
    expect(seen).toEqual([getMaze('loop'), getMaze('branch'), getMaze('stack'), getMaze('loop')]);
  });
});

describe('options and bounds', () => {
  it('applies options only on reset', () => {
    const { world } = setup();
    world.configure({ difficulty: 'hard', maze: 'branch' });
    expect(world.scoreDetail).toBe('Normal Stack');
    world.reset();
    expect(world.scoreDetail).toBe('Hard Branch');
    expect(world.maze).toBe(getMaze('branch'));
  });

  it('ignores zero time and drops time beyond the per-update cap', () => {
    const { world } = setup();
    world.steer(Direction.left);
    world.update(0);
    expect(world.robot.progress).toBe(0);
    world.update(1e12);
    expect(world.maze.start - world.robot.cell).toBeLessThanOrEqual(2);
  });

  it('never exceeds the highest score the host accepts', () => {
    const { world } = setup();
    hideBugs(world);
    world.score = MAX_SCORE - 1;
    world.steer(Direction.left);
    run(world, 500);
    expect(world.score).toBe(MAX_SCORE);
  });
});

/**
 * Plans like a careful player, using only cells the robot reaches before any active bug: to the nearest fragment,
 * else the nearest breakpoint, else the cell furthest ahead of the bugs.
 */
function botDirection(world: DebugDashWorld, from: number, map: DistanceMap): Direction | undefined {
  const bugSteps = new Float64Array(CELLS).fill(Infinity);
  for (const bug of world.freezeMs > 0 ? [] : world.bugs.filter(({ hatchMs }) => hatchMs <= 0)) {
    map.clear();
    map.aim(world.tiles, bug.cell);
    for (let cell = 0; cell < CELLS; cell++) {
      bugSteps[cell] = Math.min(bugSteps[cell], map.from(cell));
    }
  }
  const queue: { cell: number; steps: number; first: Direction | undefined }[] = [{ cell: from, steps: 0, first: undefined }];
  const seen = new Set([from]);
  let toBreakpoint: Direction | undefined;
  let retreat: Direction | undefined;
  let bestLead = -Infinity;
  for (const { cell, steps, first } of queue) {
    if (steps > 0) {
      if (world.tiles[cell] === Tile.fragment) {
        return first;
      }
      if (world.tiles[cell] === Tile.breakpoint) {
        toBreakpoint ??= first;
      }
      if (bugSteps[cell] - steps > bestLead) {
        bestLead = bugSteps[cell] - steps;
        retreat = first;
      }
    }
    for (const direction of DIRECTIONS) {
      const next = neighbour(cell, direction);
      if (world.tiles[next] !== Tile.wall && !seen.has(next) && bugSteps[next] > steps + 2) {
        seen.add(next);
        queue.push({ cell: next, steps: steps + 1, first: first ?? direction });
      }
    }
  }
  return toBreakpoint ?? retreat;
}

/** Plays until the first maze is cleared, with endless lives; returns the simulated time. */
function botClear(world: DebugDashWorld, limitMs: number): number {
  const map = new DistanceMap();
  let planned = -1;
  let plan: Direction | undefined;
  let t = 0;
  for (; t < limitMs && world.level === 1; t += 20) {
    const { cell, direction: heading, progress } = world.robot;
    const from = progress > 0 ? neighbour(cell, heading) : cell;
    if (from !== planned || progress === 0) {
      planned = from;
      plan = botDirection(world, from, map);
    }
    // A U-turn takes effect at once, even between cells, so it waits until the planned cell is almost reached.
    if (plan !== undefined && (plan !== opposite(heading) || progress === 0)) {
      world.steer(plan);
    } else if (plan !== undefined && progress > 0.8) {
      world.steer(plan);
      planned = cell;
    }
    world.lives = START_LIVES;
    world.update(20);
  }
  return t;
}

describe('whole runs', () => {
  const combinations = DEBUG_DASH_MAZES.flatMap((maze) => DEBUG_DASH_DIFFICULTIES.map((difficulty) => [maze, difficulty] as const));

  it.each(combinations)('a simple bot can clear %s on %s', (maze, difficulty) => {
    const { world } = setup({ maze, difficulty });
    botClear(world, 600_000);
    expect(world.level).toBe(2);
  });

  it('is repeatable for the same seed and inputs', () => {
    const play = () => {
      const { world, events } = setup({}, 42);
      const time = botClear(world, 600_000);
      return { time, score: world.score, events };
    };
    expect(play()).toEqual(play());
  });
});
