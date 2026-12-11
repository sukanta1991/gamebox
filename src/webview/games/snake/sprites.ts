import type { Direction } from './World';

export type SpriteKey =
  | 'food'
  | 'critter0'
  | 'critter1'
  | 'critter2'
  | 'critter3'
  | 'head0'
  | 'head1'
  | 'head2'
  | 'head3'
  | 'headOpen0'
  | 'headOpen1'
  | 'headOpen2'
  | 'headOpen3';

/** Facing right: the 3x3 head plus a 4th column that reaches into the gap ahead. */
const HEAD_RIGHT = ['f.f.', 'ffff', 'fff.'];
const HEAD_RIGHT_OPEN = ['f.ff', 'ff..', 'ffff'];

function mirror(rows: readonly string[]): string[] {
  return rows.map((row) => [...row].reverse().join(''));
}

function rotateClockwise(rows: readonly string[]): string[] {
  const width = rows[0].length;
  return Array.from({ length: width }, (_, y) => rows.map((row) => row[y]).reverse().join(''));
}

function rotateCounterClockwise(rows: readonly string[]): string[] {
  const width = rows[0].length;
  return Array.from({ length: width }, (_, y) => rows.map((row) => row[width - 1 - y]).join(''));
}

/** Indexed by `Direction` (up, right, down, left). */
function headRows(right: readonly string[]): readonly (readonly string[])[] {
  return [rotateCounterClockwise(right), right, rotateClockwise(right), mirror(right)];
}

const HEADS = headRows(HEAD_RIGHT);
const HEADS_OPEN = headRows(HEAD_RIGHT_OPEN);

/** Pixel offset of each head sprite from its cell, so the snout sits in the gap ahead. */
export const HEAD_OFFSET: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 0],
  [0, 0],
  [-1, 0],
];

export const HEAD_KEYS: readonly SpriteKey[] = ['head0', 'head1', 'head2', 'head3'];
export const HEAD_OPEN_KEYS: readonly SpriteKey[] = ['headOpen0', 'headOpen1', 'headOpen2', 'headOpen3'];
export const CRITTER_KEYS: readonly SpriteKey[] = ['critter0', 'critter1', 'critter2', 'critter3'];

/** Critters span two cells (7x3 px, drawn from the left cell). */
export const SPRITES: Readonly<Record<SpriteKey, readonly string[]>> = {
  food: ['.f.', 'f.f', '.f.'],
  critter0: ['a.aaa.a', '.aaaaa.', 'a.a.a.a'],
  critter1: ['.aaa..a', 'aaaaaaa', '.aaa..a'],
  critter2: ['aa...aa', '.aaaaa.', 'aa...aa'],
  critter3: ['.aaaaa.', 'aa.a.aa', 'a.a.a.a'],
  head0: HEADS[0],
  head1: HEADS[1],
  head2: HEADS[2],
  head3: HEADS[3],
  headOpen0: HEADS_OPEN[0],
  headOpen1: HEADS_OPEN[1],
  headOpen2: HEADS_OPEN[2],
  headOpen3: HEADS_OPEN[3],
};

export function spriteRows(key: SpriteKey): readonly string[] {
  return SPRITES[key];
}

export function headKey(direction: Direction, open: boolean): SpriteKey {
  return (open ? HEAD_OPEN_KEYS : HEAD_KEYS)[direction];
}
