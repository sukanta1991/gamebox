import type { GameManifestSource, GameOptionValue } from '../../../shared/types';

export const DEBUG_DASH_DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export const DEBUG_DASH_MAZES = ['stack', 'loop', 'branch'] as const;

export type DebugDashDifficulty = (typeof DEBUG_DASH_DIFFICULTIES)[number];
export type DebugDashMaze = (typeof DEBUG_DASH_MAZES)[number];

export const DEFAULT_DIFFICULTY: DebugDashDifficulty = 'normal';
export const DEFAULT_MAZE: DebugDashMaze = 'stack';

export const DIFFICULTY_LABELS: Readonly<Record<DebugDashDifficulty, string>> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};

export const MAZE_LABELS: Readonly<Record<DebugDashMaze, string>> = {
  stack: 'Stack',
  loop: 'Loop',
  branch: 'Branch',
};

export interface DebugDashOptions {
  readonly difficulty: DebugDashDifficulty;
  /** The first maze; later levels continue through the others in order. */
  readonly maze: DebugDashMaze;
}

export const manifest: GameManifestSource = {
  id: 'debugdash',
  title: 'Debug Dash',
  description: 'Collect code fragments in a circuit maze while bugs hunt you.',
  icon: 'bug',
  actions: ['up', 'down', 'left', 'right', 'pause'],
  modes: ['single'],
  options: [
    { id: 'difficulty', values: DEBUG_DASH_DIFFICULTIES },
    { id: 'maze', values: DEBUG_DASH_MAZES },
  ],
};

/** Narrows raw option values (settings are user-editable) to valid options, falling back to defaults. */
export function toDebugDashOptions(raw: Readonly<Record<string, GameOptionValue>>): DebugDashOptions {
  const difficulty = DEBUG_DASH_DIFFICULTIES.find((value) => value === raw.difficulty) ?? DEFAULT_DIFFICULTY;
  const maze = DEBUG_DASH_MAZES.find((value) => value === raw.maze) ?? DEFAULT_MAZE;
  return { difficulty, maze };
}
