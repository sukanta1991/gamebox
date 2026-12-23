import { describe, expect, it } from 'vitest';
import { sanitizeDetail } from '../../../../src/shared/scoring';
import {
  DEBUG_DASH_DIFFICULTIES,
  DEBUG_DASH_MAZES,
  DEFAULT_DIFFICULTY,
  DEFAULT_MAZE,
  DIFFICULTY_LABELS,
  MAZE_LABELS,
  toDebugDashOptions,
} from '../../../../src/webview/games/debugdash/manifest';

describe('debug dash manifest', () => {
  it('produces a score detail the host accepts for every combination', () => {
    for (const difficulty of DEBUG_DASH_DIFFICULTIES) {
      for (const maze of DEBUG_DASH_MAZES) {
        const detail = `${DIFFICULTY_LABELS[difficulty]} ${MAZE_LABELS[maze]}`;
        expect(sanitizeDetail(detail)).toBe(detail);
      }
    }
  });

  it('keeps valid options', () => {
    expect(toDebugDashOptions({ difficulty: 'hard', maze: 'loop' })).toEqual({ difficulty: 'hard', maze: 'loop' });
  });

  it.each([
    ['missing', {}],
    ['unknown', { difficulty: '<script>', maze: 'nope' }],
    ['object property names', { difficulty: '__proto__', maze: 'constructor' }],
    ['numbers', { difficulty: 1, maze: 2 }],
  ])('falls back to defaults when options are %s', (_label, raw) => {
    expect(toDebugDashOptions(raw)).toEqual({ difficulty: DEFAULT_DIFFICULTY, maze: DEFAULT_MAZE });
  });
});
