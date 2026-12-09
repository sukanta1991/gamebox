import { lerpColor, type Palette } from '../../engine/Sprites';
import type { ThemeKind } from '../../engine/Theme';
import { NIGHT_STEPS } from './config';

/** Sprite keys (single chars, see sprites.ts) plus scene colours. All values must be `#rrggbb` for blending. */
export interface RunnerPalette extends Palette {
  readonly h: string;
  readonly s: string;
  readonly c: string;
  readonly p: string;
  readonly k: string;
  readonly b: string;
  readonly m: string;
  readonly r: string;
  readonly t: string;
  readonly w: string;
  readonly f: string;
  readonly g: string;
  readonly u: string;
  readonly o: string;
  readonly l: string;
  readonly sky: string;
  readonly skyline: string;
  readonly lights: string;
  readonly ground: string;
  readonly groundDetail: string;
  readonly star: string;
  readonly dust: string;
  readonly exhaust: string;
}

const CHARACTER = {
  h: '#3b2a1d',
  s: '#f1c27d',
  c: '#2f80ed',
  p: '#34495e',
  k: '#1b1b1f',
  b: '#c0573e',
  m: '#8e3b28',
  r: '#d9dce3',
  t: '#e74c3c',
  w: '#5dade2',
  f: '#f39c12',
  g: '#fff3b0',
  u: '#f7c948',
  o: '#f5f3ce',
  exhaust: '#f5b041',
};

const CHARACTER_NIGHT = {
  ...CHARACTER,
  h: '#2a1d14',
  s: '#c99a63',
  c: '#2563c4',
  p: '#26354a',
  b: '#93422f',
  m: '#5e2a1d',
  // Rockets stay bright at night: they must read against the dark sky and lit windows.
  r: '#f2f5fb',
  t: '#ff5544',
  w: '#5fd0ff',
};

const LIGHT_DAY: RunnerPalette = {
  ...CHARACTER,
  l: '#ffffff',
  sky: '#f4f1e8',
  skyline: '#dcd6c8',
  lights: '#dcd6c8',
  ground: '#6b5e4b',
  groundDetail: '#a89b84',
  star: '#f4f1e8',
  dust: '#a89b84',
};

const NIGHT: RunnerPalette = {
  ...CHARACTER_NIGHT,
  l: '#2f3753',
  sky: '#121726',
  skyline: '#1f2740',
  lights: '#7a6a3c',
  ground: '#8b93a8',
  groundDetail: '#4b536a',
  star: '#e8ecf5',
  dust: '#4b536a',
};

const DARK_DAY: RunnerPalette = {
  ...CHARACTER,
  l: '#4a5470',
  sky: '#2b3245',
  skyline: '#39425a',
  lights: '#39425a',
  ground: '#a3abbd',
  groundDetail: '#5c657c',
  star: '#2b3245',
  dust: '#5c657c',
};

const HIGH_CONTRAST: RunnerPalette = {
  h: '#ffffff',
  s: '#ffffff',
  c: '#ffffff',
  p: '#ffffff',
  k: '#ffffff',
  b: '#ffd700',
  m: '#000000',
  r: '#00ffff',
  t: '#00ffff',
  w: '#000000',
  f: '#ff8c00',
  g: '#ffffff',
  u: '#ffd700',
  o: '#ffffff',
  l: '#000000',
  sky: '#000000',
  skyline: '#000000',
  lights: '#000000',
  ground: '#ffffff',
  groundDetail: '#ffffff',
  star: '#000000',
  dust: '#ffffff',
  exhaust: '#ff8c00',
};

const HIGH_CONTRAST_LIGHT: RunnerPalette = {
  h: '#000000',
  s: '#000000',
  c: '#000000',
  p: '#000000',
  k: '#000000',
  b: '#0f4a85',
  m: '#ffffff',
  r: '#b5200d',
  t: '#b5200d',
  w: '#ffffff',
  f: '#b5200d',
  g: '#000000',
  u: '#0f4a85',
  o: '#000000',
  l: '#ffffff',
  sky: '#ffffff',
  skyline: '#ffffff',
  lights: '#ffffff',
  ground: '#000000',
  groundDetail: '#000000',
  star: '#ffffff',
  dust: '#000000',
  exhaust: '#b5200d',
};

export function hasDayNight(kind: ThemeKind): boolean {
  return kind === 'light' || kind === 'dark';
}

/** `NIGHT_STEPS + 1` palettes from day to night; fixed objects so sprite caches stay small. */
export function buildPalettes(kind: ThemeKind): readonly RunnerPalette[] {
  if (kind === 'high-contrast') {
    return [HIGH_CONTRAST];
  }
  if (kind === 'high-contrast-light') {
    return [HIGH_CONTRAST_LIGHT];
  }
  const day = kind === 'light' ? LIGHT_DAY : DARK_DAY;
  return Array.from({ length: NIGHT_STEPS + 1 }, (_, step) => blend(day, NIGHT, step / NIGHT_STEPS));
}

function blend(from: RunnerPalette, to: RunnerPalette, t: number): RunnerPalette {
  const result: Record<string, string> = {};
  for (const key of Object.keys(from) as (keyof RunnerPalette)[]) {
    result[key] = lerpColor(from[key], to[key], t);
  }
  return result as unknown as RunnerPalette;
}
