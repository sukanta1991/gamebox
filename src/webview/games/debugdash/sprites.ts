import { type BugKind } from './bugs';
import type { Direction } from './mazes';

export type SpriteKey =
  | `robot${Direction}${0 | 1}`
  | `bug${BugKind}${0 | 1}`
  | `fragment${0 | 1 | 2}`
  | 'breakpoint'
  | 'coffee'
  | 'pad'
  | 'padShut'
  | 'egg'
  | 'frozen';

/** A boxy robot: antenna, visor and treads. The visor pixels are filled in per direction. */
function robotRows(eyes: readonly [string, string], treads: string): readonly string[] {
  return ['......a..', '......f..', '.fffffff.', `.f${eyes[0]}f.`, `.f${eyes[1]}f.`, '.fffffff.', 'fffffffff', treads, '.fffffff.'];
}

/** Indexed by `Direction`: up, right, down, left. */
const EYES: readonly (readonly [string, string])[] = [
  ['nanan', 'nnnnn'],
  ['nnana', 'nnana'],
  ['nnnnn', 'nanan'],
  ['anann', 'anann'],
];
const TREADS = ['fnfnfnfnf', 'nfnfnfnfn'] as const;

const SPRITES: Readonly<Record<Exclude<SpriteKey, `robot${string}`>, readonly string[]>> = {
  // Beetle: round, split shell.
  bug00: ['..g...g..', '...ggg...', 'g.ggngg.g', '.gggnggg.', 'ggggngggg', '.gggnggg.', 'g.ggngg.g', '..ggngg..', '.g.....g.'],
  bug01: ['.g.....g.', '...ggg...', '..ggngg..', 'ggggngggg', '.gggnggg.', 'ggggngggg', '..ggngg..', 'g.ggngg.g', '..g...g..'],
  // Ant: three segments on a narrow waist.
  bug10: ['.o.....o.', '..o.o.o..', '...ooo...', 'o...o...o', '.ooooooo.', '....o....', '.oooooo.o', 'o..ooo...', '...ooo...'],
  bug11: ['..o...o..', '..o.o.o..', '...ooo...', '.o..o..o.', '..ooooo..', '.o..o..o.', 'o.ooooo..', '...ooo.o.', '...ooo...'],
  // Spider: small body, long arched legs.
  bug20: ['.v.....v.', 'v.v...v.v', 'v..vvv..v', '.vvnvnvv.', '...vvv...', '.vvvvvvv.', 'v..vvv..v', 'v.v...v.v', '.v.....v.'],
  bug21: ['v.......v', 'v.v...v.v', '.v.vvv.v.', '..vnvnv..', 'vv.vvv.vv', '..vvvvv..', '.v.vvv.v.', 'v.v...v.v', 'v.......v'],
  // Fragments of code: `;`, `<>` and `{}`.
  fragment0: ['.........', '.........', '....f....', '.........', '.........', '....f....', '...f.....', '.........', '.........'],
  fragment1: ['.........', '.........', '.........', '...f.f...', '..f...f..', '...f.f...', '.........', '.........', '.........'],
  fragment2: ['.........', '.........', '..ff.ff..', '..f...f..', '.f.....f.', '..f...f..', '..ff.ff..', '.........', '.........'],
  breakpoint: ['.........', '..rrrrr..', '.rrrrrrr.', '.rrwrwrr.', '.rrwrwrr.', '.rrwrwrr.', '.rrrrrrr.', '..rrrrr..', '.........'],
  coffee: ['...a.a...', '..a.a....', '...a.a...', '.........', '.ffffff..', '.ffffffff', '.ffffff.f', '.fffffff.', '..ffff...'],
  pad: ['aaa...aaa', 'a.......a', 'a...a...a', '....aa...', '.aaaaaa..', '....aa...', 'a...a...a', 'a.......a', 'aaa...aaa'],
  padShut: ['aaa...aaa', 'a.......a', 'a.......a', '.........', '..aaaaa..', '.........', 'a.......a', 'a.......a', 'aaa...aaa'],
  egg: ['.........', '...fff...', '..fnnnf..', '.fnnfnnf.', '.fnfnfnf.', '.fnnnnnf.', '..fnnnf..', '...fff...', '.........'],
  // Selection corners around a frozen bug, drawn one pixel outside its sprite.
  frozen: [
    'fff.....fff',
    'f.........f',
    'f.........f',
    '...........',
    '...........',
    '...........',
    '...........',
    '...........',
    'f.........f',
    'f.........f',
    'fff.....fff',
  ],
};

export function spriteRows(key: SpriteKey): readonly string[] {
  if (key.startsWith('robot')) {
    return robotRows(EYES[Number(key[5])], TREADS[Number(key[6])]);
  }
  return SPRITES[key as keyof typeof SPRITES];
}

// Looked up per frame, so the keys are listed rather than built from strings.
/** Indexed by `Direction`, then animation frame. */
export const ROBOT_KEYS: readonly (readonly SpriteKey[])[] = [
  ['robot00', 'robot01'],
  ['robot10', 'robot11'],
  ['robot20', 'robot21'],
  ['robot30', 'robot31'],
];
/** Indexed by `BugKind`, then animation frame. */
export const BUG_KEYS: readonly (readonly SpriteKey[])[] = [
  ['bug00', 'bug01'],
  ['bug10', 'bug11'],
  ['bug20', 'bug21'],
];
export const FRAGMENT_KEYS: readonly SpriteKey[] = ['fragment0', 'fragment1', 'fragment2'];
