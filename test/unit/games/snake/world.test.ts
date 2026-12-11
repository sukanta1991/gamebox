import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../src/webview/engine/Rng';
import {
  BONUS,
  CELLS,
  COLS,
  DEATH_BLINK_MS,
  FOODS_PER_LEVEL_UP,
  MAX_LEVEL,
  MAX_QUEUED_TURNS,
  START_LENGTH,
  TICK_MS_BY_LEVEL,
} from '../../../../src/webview/games/snake/config';
import { SNAKE_MAZES, type SnakeOptions } from '../../../../src/webview/games/snake/manifest';
import { EMPTY, getMaze, WALL } from '../../../../src/webview/games/snake/mazes';
import { bonusPoints, Direction, SnakeWorld, stepCell, type SnakeEvent } from '../../../../src/webview/games/snake/World';

const DIRECTIONS = [Direction.up, Direction.right, Direction.down, Direction.left] as const;

function createWorld(options: Partial<SnakeOptions> = {}, reducedMotion = true, seed = 1) {
  const events: SnakeEvent[] = [];
  const world = new SnakeWorld(createRng(seed), { reducedMotion }, (event) => events.push(event));
  world.configure({ level: 5, maze: 'none', ...options });
  world.reset();
  return { world, events };
}

/** Advances exactly one move, optionally turning first. */
function step(world: SnakeWorld, direction?: Direction): void {
  if (direction !== undefined) {
    world.turn(direction);
  }
  world.update(TICK_MS_BY_LEVEL[world.level]);
}

/** Puts food directly ahead (clearing any critter that could be in the way) and moves onto it. */
function eatAhead(world: SnakeWorld): void {
  world.critter = -1;
  world.food = stepCell(world.head, world.direction);
  step(world);
}

/** Greedy BFS bot: heads for the food along free cells, else keeps going. */
function botTurn(world: SnakeWorld): void {
  const previous = new Int16Array(CELLS).fill(-1);
  const queue = [world.head];
  previous[world.head] = world.head;
  let found = -1;
  while (queue.length > 0 && found < 0) {
    const cell = queue.shift() as number;
    for (const direction of DIRECTIONS) {
      const next = stepCell(cell, direction);
      if (previous[next] === -1 && world.grid[next] === EMPTY) {
        previous[next] = cell;
        if (next === world.food) {
          found = next;
        }
        queue.push(next);
      }
    }
  }
  if (found < 0) {
    return;
  }
  let cell = found;
  while (previous[cell] !== world.head) {
    cell = previous[cell];
  }
  const direction = DIRECTIONS.find((d) => stepCell(world.head, d) === cell);
  if (direction !== undefined) {
    world.turn(direction);
  }
}

function play(seed: number, maze: SnakeOptions['maze'], maxSteps = 5000, check?: (world: SnakeWorld) => void) {
  const { world } = createWorld({ level: 9, maze }, true, seed);
  for (let i = 0; i < maxSteps && !world.isOver; i++) {
    botTurn(world);
    step(world);
    check?.(world);
  }
  return world;
}

describe('stepCell', () => {
  it('wraps on all four edges', () => {
    const lastRow = CELLS - COLS;
    expect(stepCell(COLS - 1, Direction.right)).toBe(0);
    expect(stepCell(0, Direction.left)).toBe(COLS - 1);
    expect(stepCell(0, Direction.up)).toBe(lastRow);
    expect(stepCell(lastRow, Direction.down)).toBe(0);
  });
});

describe('bonusPoints', () => {
  it('scales with level and falls as the timer runs out', () => {
    expect(bonusPoints(5, BONUS.lifetimeTicks)).toBe(5 * BONUS.maxMultiplier);
    expect(bonusPoints(5, 0)).toBe(5 * BONUS.minMultiplier);
    for (let ticks = 1; ticks <= BONUS.lifetimeTicks; ticks++) {
      expect(bonusPoints(3, ticks)).toBeGreaterThanOrEqual(bonusPoints(3, ticks - 1));
    }
  });
});

describe('SnakeWorld', () => {
  it('starts with the configured length facing right', () => {
    const { world } = createWorld();
    expect(world.length).toBe(START_LENGTH);
    expect(world.direction).toBe(Direction.right);
    expect(world.head).toBe(getMaze('none').start);
  });

  it.each([1, 2, 3, 4, 5, 6, 7, 8, 9] as const)('moves one cell per tick at level %i', (level) => {
    const { world } = createWorld({ level });
    world.food = -1;
    const start = world.head;
    world.update(TICK_MS_BY_LEVEL[level] - 1);
    expect(world.head).toBe(start);
    world.update(1);
    expect(world.head).toBe(start + 1);
  });

  it('wraps through the right edge', () => {
    const { world } = createWorld();
    world.food = -1;
    const row = world.head - (world.head % COLS);
    for (let i = 0; i < COLS; i++) {
      step(world);
    }
    expect(world.head).toBe(getMaze('none').start);
    expect(world.head - (world.head % COLS)).toBe(row);
    expect(world.dying).toBe(false);
  });

  it('grows by one and scores the current level per food', () => {
    const { world, events } = createWorld({ level: 4 });
    eatAhead(world);
    expect(world.length).toBe(START_LENGTH + 1);
    expect(world.score).toBe(4);
    expect(world.foodsEaten).toBe(1);
    expect(events).toEqual(['eat']);
    expect(world.grid[world.food]).toBe(EMPTY);
  });

  it('ignores reverse and same-direction turns', () => {
    const { world } = createWorld();
    world.food = -1;
    const start = world.head;
    step(world, Direction.left);
    step(world, Direction.right);
    expect(world.head).toBe(start + 2);
    expect(world.dying).toBe(false);
  });

  it(`queues at most ${MAX_QUEUED_TURNS} turns, one per move`, () => {
    const { world } = createWorld();
    world.food = -1;
    world.turn(Direction.up);
    world.turn(Direction.left);
    world.turn(Direction.down);
    const start = world.head;
    step(world);
    expect(world.head).toBe(stepCell(start, Direction.up));
    step(world);
    expect(world.head).toBe(stepCell(stepCell(start, Direction.up), Direction.left));
    step(world);
    expect(world.direction).toBe(Direction.left);
  });

  it('survives a quick double turn that would reverse in one move', () => {
    const { world } = createWorld();
    world.food = -1;
    world.turn(Direction.up);
    world.turn(Direction.left);
    step(world);
    step(world);
    expect(world.dying).toBe(false);
    expect(world.direction).toBe(Direction.left);
  });

  it('lets the head move into the cell the tail is leaving', () => {
    const { world } = createWorld();
    eatAhead(world);
    world.food = -1;
    expect(world.length).toBe(START_LENGTH + 1);
    for (const direction of [Direction.down, Direction.left, Direction.left, Direction.up, Direction.right, Direction.right]) {
      step(world, direction);
      expect(world.dying).toBe(false);
    }
    expect(world.length).toBe(START_LENGTH + 1);
  });

  it('dies when the head hits the body', () => {
    const { world, events } = createWorld();
    world.food = -1;
    step(world, Direction.down);
    step(world, Direction.left);
    step(world, Direction.up);
    expect(world.isOver).toBe(true);
    expect(events).toEqual(['crash']);
  });

  it('dies on a wall', () => {
    const { world, events } = createWorld({ maze: 'box' });
    world.food = -1;
    for (let i = 0; i < COLS && !world.isOver; i++) {
      step(world);
    }
    expect(world.isOver).toBe(true);
    expect(world.won).toBe(false);
    expect(events).toEqual(['crash']);
  });

  it('wraps through maze openings', () => {
    const { world } = createWorld({ maze: 'tunnel' });
    world.food = -1;
    for (let i = 0; i < COLS * 2; i++) {
      step(world);
    }
    expect(world.dying).toBe(false);
  });

  it.each(SNAKE_MAZES)('lays out the %s maze walls on reset', (maze) => {
    const { world } = createWorld({ maze });
    const { walls } = getMaze(maze);
    for (let cell = 0; cell < CELLS; cell++) {
      expect(world.grid[cell] === WALL).toBe(walls[cell] === WALL);
    }
  });

  it('blinks before game over, unless motion is reduced', () => {
    const { world } = createWorld({ maze: 'box' }, false);
    world.food = -1;
    while (!world.dying) {
      step(world);
    }
    expect(world.isOver).toBe(false);
    let blinked = false;
    for (let t = 0; t < DEATH_BLINK_MS - 1; t += 1) {
      world.update(1);
      blinked ||= world.hidden;
    }
    expect(blinked).toBe(true);
    expect(world.isOver).toBe(false);
    world.update(1);
    expect(world.isOver).toBe(true);
  });

  it('spawns a bonus critter every few foods', () => {
    const { world } = createWorld();
    for (let i = 0; i < BONUS.everyFoods - 1; i++) {
      eatAhead(world);
      expect(world.critter).toBe(-1);
    }
    eatAhead(world);
    expect(world.critter).toBeGreaterThanOrEqual(0);
    expect(world.critterTicks).toBe(BONUS.lifetimeTicks);
    expect(world.critter % COLS).toBeLessThan(COLS - 1);
  });

  it('removes the critter when its timer runs out', () => {
    const { world } = createWorld();
    for (let i = 0; i < BONUS.everyFoods; i++) {
      eatAhead(world);
    }
    world.food = -1;
    world.critter = 0;
    for (let i = 0; i < BONUS.lifetimeTicks - 1; i++) {
      step(world);
    }
    expect(world.critter).toBe(0);
    step(world);
    expect(world.critter).toBe(-1);
  });

  it('scores a critter by its remaining time', () => {
    const { world, events } = createWorld({ level: 3 });
    world.food = -1;
    world.critter = stepCell(world.head, Direction.right);
    world.critterTicks = 30;
    step(world);
    expect(world.score).toBe(bonusPoints(3, 30));
    expect(world.critter).toBe(-1);
    expect(events).toEqual(['bonus']);
  });

  it(`levels up every ${FOODS_PER_LEVEL_UP} foods`, () => {
    const { world, events } = createWorld({ level: 8 }, false);
    for (let i = 0; i < FOODS_PER_LEVEL_UP; i++) {
      eatAhead(world);
    }
    expect(world.level).toBe(9);
    expect(world.score).toBe(8 * FOODS_PER_LEVEL_UP);
    expect(world.flashMs).toBeGreaterThan(0);
    expect(events.filter((e) => e === 'levelUp')).toHaveLength(1);
  });

  it(`caps the level at ${MAX_LEVEL}`, () => {
    const { world, events } = createWorld({ level: MAX_LEVEL });
    for (let i = 0; i < FOODS_PER_LEVEL_UP; i++) {
      eatAhead(world);
    }
    expect(world.level).toBe(MAX_LEVEL);
    expect(events).not.toContain('levelUp');
  });

  it('wins when no free cell is left for food', () => {
    const { world } = createWorld();
    const ahead = stepCell(world.head, Direction.right);
    for (let cell = 0; cell < CELLS; cell++) {
      if (world.grid[cell] === EMPTY && cell !== ahead) {
        world.grid[cell] = WALL;
      }
    }
    eatAhead(world);
    expect(world.won).toBe(true);
    expect(world.isOver).toBe(true);
  });

  it('applies configure only on the next reset', () => {
    const { world } = createWorld({ level: 3, maze: 'box' });
    expect(world.scoreDetail).toBe('L3 Box');
    world.configure({ level: 7, maze: 'apartment' });
    expect(world.level).toBe(3);
    expect(world.scoreDetail).toBe('L3 Box');
    world.reset();
    expect(world.level).toBe(7);
    expect(world.scoreDetail).toBe('L7 Apartment');
  });

  it.each(SNAKE_MAZES)('never places food or critters on occupied cells (%s)', (maze) => {
    for (let seed = 1; seed <= 10; seed++) {
      play(seed, maze, 1500, (world) => {
        if (world.food >= 0) {
          expect(world.grid[world.food]).toBe(EMPTY);
        }
        if (world.critter >= 0) {
          expect(world.grid[world.critter]).toBe(EMPTY);
          expect(world.grid[world.critter + 1]).toBe(EMPTY);
          expect([world.critter, world.critter + 1]).not.toContain(world.food);
        }
      });
    }
  });

  it.each(SNAKE_MAZES)('plays deterministically for a seed (%s)', (maze) => {
    const first = play(42, maze);
    const second = play(42, maze);
    expect(second.score).toBe(first.score);
    expect(second.foodsEaten).toBe(first.foodsEaten);
    expect(first.foodsEaten).toBeGreaterThan(10);
  });
});
