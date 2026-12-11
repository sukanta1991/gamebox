import { describe, expect, it } from 'vitest';
import { isWebviewMessage } from '../../src/shared/messages';
import { MAX_SCORE } from '../../src/shared/scoring';

describe('isWebviewMessage', () => {
  it.each([
    { type: 'ready' },
    { type: 'gameOver', score: 0 },
    { type: 'gameOver', score: MAX_SCORE },
    { type: 'submitScore', score: 120, name: 'Ada' },
    { type: 'submitScore', score: 120, name: '  A  B ' },
    { type: 'setSound', enabled: false },
    { type: 'gameOver', score: 10, detail: 'L5 Box' },
    { type: 'setOption', option: 'level', value: 5 },
    { type: 'setOption', option: 'maze', value: 'box' },
  ])('accepts %j', (message) => {
    expect(isWebviewMessage(message)).toBe(true);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['a string', 'ready'],
    ['an array', ['ready']],
    ['no type', {}],
    ['unknown type', { type: 'deleteEverything' }],
    ['non-string type', { type: 1 }],
    ['host message type', { type: 'init' }],
    ['missing score', { type: 'gameOver' }],
    ['string score', { type: 'gameOver', score: '10' }],
    ['NaN score', { type: 'gameOver', score: Number.NaN }],
    ['Infinity score', { type: 'gameOver', score: Number.POSITIVE_INFINITY }],
    ['negative score', { type: 'gameOver', score: -1 }],
    ['float score', { type: 'gameOver', score: 1.5 }],
    ['oversized score', { type: 'gameOver', score: MAX_SCORE + 1 }],
    ['missing name', { type: 'submitScore', score: 5 }],
    ['empty name', { type: 'submitScore', score: 5, name: '   ' }],
    ['long name', { type: 'submitScore', score: 5, name: 'A'.repeat(13) }],
    ['script name', { type: 'submitScore', score: 5, name: '<script>' }],
    ['quote name', { type: 'submitScore', score: 5, name: `a"b` }],
    ['object name', { type: 'submitScore', score: 5, name: { toString: (): string => 'Ada' } }],
    ['bad submit score', { type: 'submitScore', score: -5, name: 'Ada' }],
    ['string enabled', { type: 'setSound', enabled: 'true' }],
    ['missing enabled', { type: 'setSound' }],
    ['markup detail', { type: 'gameOver', score: 5, detail: '<b>' }],
    ['long detail', { type: 'gameOver', score: 5, detail: 'A'.repeat(25) }],
    ['numeric detail', { type: 'gameOver', score: 5, detail: 5 }],
    ['missing option', { type: 'setOption', value: 5 }],
    ['non-string option', { type: 'setOption', option: 1, value: 5 }],
    ['capitalised option', { type: 'setOption', option: 'Level', value: 5 }],
    ['dashed option', { type: 'setOption', option: 'a-b', value: 5 }],
    ['long option', { type: 'setOption', option: 'a'.repeat(33), value: 5 }],
    ['missing value', { type: 'setOption', option: 'level' }],
    ['null value', { type: 'setOption', option: 'level', value: null }],
    ['float value', { type: 'setOption', option: 'level', value: 1.5 }],
    ['long value', { type: 'setOption', option: 'maze', value: 'x'.repeat(33) }],
    ['object value', { type: 'setOption', option: 'maze', value: { toString: (): string => 'box' } }],
  ])('rejects %s', (_label, message) => {
    expect(isWebviewMessage(message)).toBe(false);
  });
});
