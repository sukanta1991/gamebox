import { beforeEach, describe, expect, it } from 'vitest';
import { GameSession } from '../../src/extension/panel/GameSession';
import { ScoreStore } from '../../src/extension/storage/ScoreStore';
import type { HostMessage } from '../../src/shared/messages';
import type { GameManifest, GameOptionValue, GameSettings } from '../../src/shared/types';
import { FakeMemento } from './fakes';

const game: GameManifest = {
  id: 'runner',
  title: 'The Runner',
  description: '',
  icon: 'rocket',
  script: 'runner.js',
  actions: ['jump'],
  modes: ['single'],
  options: [
    { id: 'level', values: [1, 2, 3] },
    { id: 'maze', values: ['none', 'box'] },
  ],
};
const settings: GameSettings = { soundEnabled: true, keys: { jump: ['Space'] }, options: {} };

describe('GameSession', () => {
  let scores: ScoreStore;
  let posted: HostMessage[];
  let warnings: string[];
  let soundCalls: boolean[];
  let optionCalls: [string, GameOptionValue][];
  let session: GameSession;

  beforeEach(() => {
    scores = new ScoreStore(new FakeMemento());
    posted = [];
    warnings = [];
    soundCalls = [];
    optionCalls = [];
    session = new GameSession({
      game,
      scores,
      readSettings: () => settings,
      setSound: async (enabled) => {
        soundCalls.push(enabled);
      },
      setOption: async (option, value) => {
        optionCalls.push([option, value]);
      },
      post: (message) => posted.push(message),
      warn: (message) => warnings.push(message),
    });
  });

  it('answers ready with init', async () => {
    await scores.add('runner', 'KIM', 40);
    await session.handle({ type: 'ready' });
    expect(posted).toEqual([
      { type: 'init', gameId: 'runner', settings, scores: scores.get('runner'), lastInitials: 'KIM' },
    ]);
  });

  it('saves a qualifying score once and returns its rank', async () => {
    await session.handle({ type: 'gameOver', score: 70 });
    expect(posted.at(-1)).toEqual({ type: 'gameOverResult', score: 70, qualifies: true, lastInitials: '' });

    await session.handle({ type: 'submitScore', score: 70, name: 'Ada' });
    expect(posted.at(-1)).toMatchObject({ type: 'scoresUpdated', rank: 1 });
    expect(scores.get('runner')).toHaveLength(1);

    await session.handle({ type: 'submitScore', score: 70, name: 'Ada' });
    expect(scores.get('runner')).toHaveLength(1);
    expect(warnings).toHaveLength(1);
  });

  it('rejects a submitted score that differs from gameOver', async () => {
    await session.handle({ type: 'gameOver', score: 70 });
    await session.handle({ type: 'submitScore', score: 9_999, name: 'Ada' });
    expect(scores.get('runner')).toEqual([]);
    expect(warnings).toHaveLength(1);
  });

  it('does not accept a submit for a non-qualifying gameOver', async () => {
    await session.handle({ type: 'gameOver', score: 0 });
    expect(posted.at(-1)).toMatchObject({ type: 'gameOverResult', qualifies: false });
    await session.handle({ type: 'submitScore', score: 0, name: 'Ada' });
    expect(scores.get('runner')).toEqual([]);
  });

  it('forwards sound toggles', async () => {
    await session.handle({ type: 'setSound', enabled: false });
    expect(soundCalls).toEqual([false]);
  });

  it('forwards option values the manifest allows', async () => {
    await session.handle({ type: 'setOption', option: 'level', value: 2 });
    await session.handle({ type: 'setOption', option: 'maze', value: 'box' });
    expect(optionCalls).toEqual([
      ['level', 2],
      ['maze', 'box'],
    ]);
    expect(warnings).toEqual([]);
  });

  it.each([
    ['unknown option', { type: 'setOption', option: 'speed', value: 2 }],
    ['value not in the manifest', { type: 'setOption', option: 'level', value: 9 }],
    ['value of the wrong type', { type: 'setOption', option: 'level', value: '2' }],
  ])('drops a %s', async (_label, message) => {
    await session.handle(message);
    expect(optionCalls).toEqual([]);
    expect(warnings).toHaveLength(1);
  });

  it('saves the detail sent with the qualifying gameOver', async () => {
    await session.handle({ type: 'gameOver', score: 70, detail: '  L2   Box ' });
    await session.handle({ type: 'submitScore', score: 70, name: 'Ada', detail: 'Forged' });
    expect(scores.get('runner')[0].detail).toBe('L2 Box');
  });

  it('does not carry a detail over to a later gameOver without one', async () => {
    await session.handle({ type: 'gameOver', score: 70, detail: 'L2 Box' });
    await session.handle({ type: 'gameOver', score: 80 });
    await session.handle({ type: 'submitScore', score: 80, name: 'Ada' });
    expect(scores.get('runner')[0]).not.toHaveProperty('detail');
  });

  it('drops invalid messages without posting', async () => {
    await session.handle({ type: 'submitScore', score: 1, name: '<b>' });
    await session.handle('garbage');
    expect(posted).toEqual([]);
    expect(warnings).toEqual([
      'Dropped invalid message from runner: type "submitScore"',
      'Dropped invalid message from runner: string',
    ]);
  });
});
