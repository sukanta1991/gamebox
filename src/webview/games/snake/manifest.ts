import type { GameManifestSource, GameOptionValue } from '../../../shared/types';

export const SNAKE_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export const SNAKE_MAZES = ['none', 'box', 'tunnel', 'mill', 'rails', 'apartment'] as const;

export type SnakeLevel = (typeof SNAKE_LEVELS)[number];
export type SnakeMaze = (typeof SNAKE_MAZES)[number];

export const DEFAULT_LEVEL: SnakeLevel = 5;
export const DEFAULT_MAZE: SnakeMaze = 'none';

export const MAZE_LABELS: Readonly<Record<SnakeMaze, string>> = {
  none: 'No maze',
  box: 'Box',
  tunnel: 'Tunnel',
  mill: 'Mill',
  rails: 'Rails',
  apartment: 'Apartment',
};

export interface SnakeOptions {
  readonly level: SnakeLevel;
  readonly maze: SnakeMaze;
}

export const manifest: GameManifestSource = {
  id: 'snake',
  title: 'Snake',
  description: 'Classic phone-style snake with mazes and levels.',
  icon: 'snake',
  actions: ['up', 'down', 'left', 'right', 'pause'],
  modes: ['single'],
  options: [
    { id: 'level', values: SNAKE_LEVELS },
    { id: 'maze', values: SNAKE_MAZES },
  ],
};

/** Narrows raw option values (settings are user-editable) to valid Snake options, falling back to defaults. */
export function toSnakeOptions(raw: Readonly<Record<string, GameOptionValue>>): SnakeOptions {
  const level = SNAKE_LEVELS.find((value) => value === raw.level) ?? DEFAULT_LEVEL;
  const maze = SNAKE_MAZES.find((value) => value === raw.maze) ?? DEFAULT_MAZE;
  return { level, maze };
}
