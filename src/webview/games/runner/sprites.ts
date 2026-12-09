import { WALL } from './config';

// Palette keys: h hair, s skin, c shirt, p pants, k ink, b brick, m mortar, r rocket, t fin, w window,
// f flame, g flame core, u sun, o moon, l cloud. `.` is transparent.

const HEAD = [
  '....hhhh....',
  '...hhhhhh...',
  '...hsssss...',
  '...hsssks...',
  '....sssss...',
  '.....ss.....',
];

const DEAD_HEAD = [
  '....hhhh....',
  '...hhhhhh...',
  '...hssksk...',
  '...hsssks...',
  '....ssksk...',
  '.....ss.....',
];

const TORSO = [
  '...cccccc...',
  '..cccccccc..',
  '..cccccccc..',
  '.scccccccs..',
  '.s.cccccc.s.',
  '...cccccc...',
];

const LEGS_STRIDE = [
  '...pppppp...',
  '...pp..pp...',
  '..pp....pp..',
  '..pp.....pp.',
  '.pp......pp.',
  '.pp.......pp',
  '.pp.......pp',
  'kkk.......kk',
];

const LEGS_PASS = [
  '...pppppp...',
  '....pppp....',
  '....pp.pp...',
  '....pp.pp...',
  '....pp..pp..',
  '...pp...pp..',
  '...pp...pp..',
  '..kkk..kkk..',
];

const LEGS_TUCK = [
  '...pppppp...',
  '..pppppppp..',
  '..pp....pp..',
  '.pp......pp.',
  '.kk......kk.',
  '............',
  '............',
  '............',
];

const DUCK_TOP = [
  '............hhhh..',
  '...........hhhhhh.',
  '...........hsssks.',
  '..cccccccccssssss.',
  '.ccccccccccc.ss...',
  '.cccccccccccs.....',
  '..ccccccccc..s....',
  '..pppppppp........',
];

export const SPRITES = {
  run1: [...HEAD, ...TORSO, ...LEGS_STRIDE],
  run2: [...HEAD, ...TORSO, ...LEGS_PASS],
  jump: [...HEAD, ...TORSO, ...LEGS_TUCK],
  dead: [...DEAD_HEAD, ...TORSO, ...LEGS_PASS],
  duck1: [...DUCK_TOP, '..pp.....pp.......', '.pp.......pp......', '.pp........pp.....', 'kkk........kkk....'],
  duck2: [...DUCK_TOP, '...pp..pp.........', '...pp..pp.........', '..pp...pp.........', '.kkk..kkk.........'],
  rocket1: [
    '...........tt.......',
    '..krrrrrrrrrtt......',
    '.krrwwrrrrrrrrr.ffg.',
    'krrrwwrrrrrrrrrrfggf',
    '.krrrrrrrrrrrrr.ffg.',
    '..krrrrrrrrrtt......',
    '...........tt.......',
  ],
  rocket2: [
    '...........tt.......',
    '..krrrrrrrrrtt......',
    '.krrwwrrrrrrrrr.fg..',
    'krrrwwrrrrrrrrrrffgg',
    '.krrrrrrrrrrrrr.fg..',
    '..krrrrrrrrrtt......',
    '...........tt.......',
  ],
  sun: ['..uuuu..', '.uuuuuu.', 'uuuuuuuu', 'uuuuuuuu', 'uuuuuuuu', 'uuuuuuuu', '.uuuuuu.', '..uuuu..'],
  moon: ['..oooo..', '.ooo....', 'ooo.....', 'ooo.....', 'ooo.....', 'ooo.....', '.ooo....', '..oooo..'],
  cloud: ['.....llll.......', '...llllllll.....', '.llllllllllll...', 'llllllllllllllll', '.llllllllllllll.'],
} satisfies Record<string, readonly string[]>;

export type FixedSpriteKey = keyof typeof SPRITES;
export type WallSpriteKey = `wall-${number}-${number}-${number}`;
export type SpriteKey = FixedSpriteKey | WallSpriteKey;

export function wallKey(width: number, height: number, count: number): WallSpriteKey {
  return `wall-${width}-${height}-${count}`;
}

/** Brick wall cluster: `count` walls of `width`×`height` with mortar lines and staggered joints. */
export function wallRows(width: number, height: number, count: number): string[] {
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    const course = Math.floor(y / 4);
    let row = '';
    for (let wall = 0; wall < count; wall++) {
      if (wall > 0) {
        row += '.'.repeat(WALL.clusterGap);
      }
      for (let x = 0; x < width; x++) {
        const edge = x === 0 || x === width - 1 || y === 0;
        const mortar = y % 4 === 3 || (x + (course % 2) * 4) % 8 === 7;
        row += edge ? 'k' : mortar ? 'm' : 'b';
      }
    }
    rows.push(row);
  }
  return rows;
}

export function spriteRows(key: SpriteKey): readonly string[] {
  if (key in SPRITES) {
    return SPRITES[key as FixedSpriteKey];
  }
  const [, width, height, count] = key.split('-').map(Number);
  return wallRows(width, height, count);
}
