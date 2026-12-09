import { isValidScore, sanitizeName } from './scoring';
import type { GameSettings, GameView, ScoreEntry } from './types';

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
  | { readonly type: 'gameOver'; readonly score: number }
  | { readonly type: 'submitScore'; readonly score: number; readonly name: string }
  | { readonly type: 'setSound'; readonly enabled: boolean };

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
      return isValidScore(message.score);
    case 'submitScore':
      return isValidScore(message.score) && typeof message.name === 'string' && sanitizeName(message.name) !== undefined;
    case 'setSound':
      return typeof message.enabled === 'boolean';
    default:
      return false;
  }
}
