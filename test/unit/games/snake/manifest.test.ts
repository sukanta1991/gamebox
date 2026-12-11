import { describe, expect, it } from 'vitest';
import { sanitizeDetail } from '../../../../src/shared/scoring';
import {
  DEFAULT_LEVEL,
  DEFAULT_MAZE,
  manifest,
  MAZE_LABELS,
  SNAKE_LEVELS,
  SNAKE_MAZES,
  toSnakeOptions,
} from '../../../../src/webview/games/snake/manifest';

describe('snake manifest', () => {
  it('declares the level and maze options', () => {
    expect(manifest.id).toBe('snake');
    expect(manifest.title).toBe('Snake');
    expect(manifest.options).toEqual([
      { id: 'level', values: SNAKE_LEVELS },
      { id: 'maze', values: SNAKE_MAZES },
    ]);
    expect(SNAKE_LEVELS).toContain(DEFAULT_LEVEL);
    expect(SNAKE_MAZES).toContain(DEFAULT_MAZE);
  });

  it('labels every maze', () => {
    expect(Object.keys(MAZE_LABELS).sort()).toEqual([...SNAKE_MAZES].sort());
  });

  it('produces a valid score detail for every combination', () => {
    for (const level of SNAKE_LEVELS) {
      for (const maze of SNAKE_MAZES) {
        const detail = `L${level} ${MAZE_LABELS[maze]}`;
        expect(sanitizeDetail(detail)).toBe(detail);
      }
    }
  });

  it('keeps valid options', () => {
    expect(toSnakeOptions({ level: 2, maze: 'rails' })).toEqual({ level: 2, maze: 'rails' });
  });

  it.each([
    ['missing', {}],
    ['out of range level', { level: 10, maze: 'nope' }],
    ['string level', { level: '3', maze: 1 }],
  ])('falls back to defaults when %s', (_label, raw) => {
    expect(toSnakeOptions(raw)).toEqual({ level: DEFAULT_LEVEL, maze: DEFAULT_MAZE });
  });
});
