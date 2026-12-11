import { isValidScore, sanitizeDetail, sanitizeName } from './scoring';
import type { GameOptionValue, GameSettings, GameView, ScoreEntry } from './types';

const OPTION_ID_PATTERN = /^[a-z][A-Za-z0-9]{0,31}$/;
const MAX_OPTION_VALUE_LENGTH = 32;

export type HostMessage =
  | {
      readonly type: 'init';
      readonly gameId: string;
      readonly settings: GameSettings;
      readonly scores: readonly ScoreEntry[];
      readonly lastInitials: string;
    }
  | { readonly type: 'settingsChanged'; readonly settings: GameSettings }
  | { readonly type: 'gameOverResult'; readonly score: number; readonly qualifies: boolean; readonly lastInitials: string }
  | { readonly type: 'scoresUpdated'; readonly scores: readonly ScoreEntry[]; readonly rank?: number }
  | { readonly type: 'showView'; readonly view: GameView };

export type WebviewMessage =
  | { readonly type: 'ready' }
  | { readonly type: 'gameOver'; readonly score: number; readonly detail?: string }
  | { readonly type: 'submitScore'; readonly score: number; readonly name: string }
  | { readonly type: 'setSound'; readonly enabled: boolean }
  | { readonly type: 'setOption'; readonly option: string; readonly value: GameOptionValue };

export type MessageOfType<M extends { type: string }, T extends M['type']> = Extract<M, { type: T }>;

/** Webview content is untrusted input to the host; every inbound message must pass this check. */
export function isWebviewMessage(value: unknown): value is WebviewMessage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const message = value as Record<string, unknown>;
  switch (message.type) {
    case 'ready':
      return true;
    case 'gameOver':
      return (
        isValidScore(message.score) &&
        (message.detail === undefined || (typeof message.detail === 'string' && sanitizeDetail(message.detail) !== undefined))
      );
    case 'submitScore':
      return isValidScore(message.score) && typeof message.name === 'string' && sanitizeName(message.name) !== undefined;
    case 'setSound':
      return typeof message.enabled === 'boolean';
    case 'setOption':
      return typeof message.option === 'string' && OPTION_ID_PATTERN.test(message.option) && isOptionValue(message.value);
    default:
      return false;
  }
}

function isOptionValue(value: unknown): value is GameOptionValue {
  return (typeof value === 'string' && value.length <= MAX_OPTION_VALUE_LENGTH) || Number.isSafeInteger(value);
}
