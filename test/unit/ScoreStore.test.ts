import { describe, expect, it } from 'vitest';
import { LAST_INITIALS_KEY, MAX_SCORES, SCORES_KEY, ScoreStore } from '../../src/extension/storage/ScoreStore';
import { sanitizeName } from '../../src/shared/scoring';
import { FakeMemento } from './fakes';

const day = (n: number) => new Date(Date.UTC(2026, 0, n));

async function fill(store: ScoreStore, scores: number[]): Promise<void> {
  for (const [i, score] of scores.entries()) {
    await store.add('runner', 'AAA', score, day(i + 1));
  }
}

describe('sanitizeName', () => {
  it('trims and collapses whitespace', () => {
    expect(sanitizeName('  Ada   L  ')).toBe('Ada L');
  });

  it.each(['', '   ', 'ThirteenChars', '<script>', 'a"b', 'naïve'])('rejects %j', (raw) => {
    expect(sanitizeName(raw)).toBeUndefined();
  });
});

describe('ScoreStore', () => {
  it('registers its keys for Settings Sync', () => {
    const memento = new FakeMemento();
    new ScoreStore(memento);
    expect(memento.syncedKeys).toEqual([SCORES_KEY, LAST_INITIALS_KEY]);
  });

  it('sorts best-first and returns the rank', async () => {
    const store = new ScoreStore(new FakeMemento());
    await fill(store, [100, 300]);
    expect(await store.add('runner', 'BOB', 200, day(9))).toBe(2);
    expect(store.get('runner').map((s) => s.score)).toEqual([300, 200, 100]);
  });

  it('ranks an equal score after the earlier one', async () => {
    const store = new ScoreStore(new FakeMemento());
    await store.add('runner', 'OLD', 500, day(1));
    expect(await store.add('runner', 'NEW', 500, day(2))).toBe(2);
  });

  it(`keeps only the top ${MAX_SCORES}`, async () => {
    const store = new ScoreStore(new FakeMemento());
    await fill(store, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
    const scores = store.get('runner').map((s) => s.score);
    expect(scores).toHaveLength(MAX_SCORES);
    expect(scores.at(-1)).toBe(20);
  });

  it('does not qualify a score equal to the 10th', async () => {
    const store = new ScoreStore(new FakeMemento());
    await fill(store, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(store.qualifies('runner', 10)).toBe(false);
    expect(store.qualifies('runner', 11)).toBe(true);
    expect(await store.add('runner', 'ZED', 10)).toBeUndefined();
  });

  it.each([0, -5, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 2])('rejects score %s', async (score) => {
    const store = new ScoreStore(new FakeMemento());
    expect(await store.add('runner', 'AAA', score)).toBeUndefined();
    expect(store.get('runner')).toEqual([]);
  });

  it('rejects invalid names', async () => {
    const store = new ScoreStore(new FakeMemento());
    expect(await store.add('runner', '<img>', 50)).toBeUndefined();
  });

  it('stores a sanitized detail, and none when it is invalid', async () => {
    const store = new ScoreStore(new FakeMemento());
    await store.add('runner', 'AAA', 50, day(1), ' L5  Box ');
    await store.add('runner', 'BBB', 40, day(2), '<b>');
    await store.add('runner', 'CCC', 30, day(3));
    const [first, second, third] = store.get('runner');
    expect(first.detail).toBe('L5 Box');
    expect(second).not.toHaveProperty('detail');
    expect(third).not.toHaveProperty('detail');
  });

  it('remembers the last initials', async () => {
    const store = new ScoreStore(new FakeMemento());
    expect(store.lastInitials()).toBe('');
    await store.add('runner', ' KIM ', 50);
    expect(store.lastInitials()).toBe('KIM');
  });

  it('resets one game or all games', async () => {
    const store = new ScoreStore(new FakeMemento());
    await store.add('runner', 'AAA', 50);
    await store.add('other', 'AAA', 50);
    await store.reset('runner');
    expect(store.get('runner')).toEqual([]);
    expect(store.get('other')).toHaveLength(1);
    await store.reset();
    expect(store.get('other')).toEqual([]);
  });

  it('recovers from corrupt stored data', async () => {
    const memento = new FakeMemento();
    memento.data.set(SCORES_KEY, {
      runner: [
        { name: 'OK', score: 5, at: day(1).toISOString() },
        { name: 'Tagged', score: 4, at: day(1).toISOString(), detail: 'L5 Box' },
        { name: 'BadTag', score: 3, at: day(1).toISOString(), detail: '<script>' },
        { name: 'NumTag', score: 2, at: day(1).toISOString(), detail: 7 },
        { name: '<b>', score: 9, at: day(1).toISOString() },
        { name: 'NaN', score: 'x', at: day(1).toISOString() },
        { name: 'Date', score: 7, at: 'not a date' },
        null,
      ],
      other: 'garbage',
    });
    memento.data.set(LAST_INITIALS_KEY, 42);
    const store = new ScoreStore(memento);
    expect(store.get('runner').map((s) => s.name)).toEqual(['OK', 'Tagged']);
    expect(store.get('other')).toEqual([]);
    expect(store.lastInitials()).toBe('');

    memento.data.set(SCORES_KEY, ['not', 'a', 'table']);
    expect(store.get('runner')).toEqual([]);
    expect(await store.add('runner', 'NEW', 1)).toBe(1);
  });
});
