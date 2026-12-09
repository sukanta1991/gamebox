import { isWebviewMessage, type HostMessage } from '../../shared/messages';
import type { GameManifest, GameSettings } from '../../shared/types';
import type { ScoreStore } from '../storage/ScoreStore';

export interface GameSessionDeps {
  readonly game: GameManifest;
  readonly scores: ScoreStore;
  readSettings(): GameSettings;
  setSound(enabled: boolean): PromiseLike<void>;
  post(message: HostMessage): void;
  warn(message: string): void;
}

/** Host side of one game panel's message protocol; free of `vscode` imports so it is unit-testable. */
export class GameSession {
  private pendingScore: number | undefined;

  constructor(private readonly deps: GameSessionDeps) {}

  async handle(raw: unknown): Promise<void> {
    const { game, scores, post, warn } = this.deps;
    if (!isWebviewMessage(raw)) {
      warn(`Dropped invalid message from ${game.id}: ${summarize(raw)}`);
      return;
    }
    switch (raw.type) {
      case 'ready':
        post({
          type: 'init',
          gameId: game.id,
          settings: this.deps.readSettings(),
          scores: scores.get(game.id),
          lastInitials: scores.lastInitials(),
        });
        return;
      case 'gameOver': {
        const qualifies = scores.qualifies(game.id, raw.score);
        this.pendingScore = qualifies ? raw.score : undefined;
        post({ type: 'gameOverResult', score: raw.score, qualifies, lastInitials: scores.lastInitials() });
        return;
      }
      case 'submitScore': {
        // Only the score from the latest qualifying gameOver can be saved, and only once.
        if (raw.score !== this.pendingScore) {
          warn(`Dropped submitScore from ${game.id}: no matching qualifying gameOver`);
          return;
        }
        this.pendingScore = undefined;
        const rank = await scores.add(game.id, raw.name, raw.score);
        post({ type: 'scoresUpdated', scores: scores.get(game.id), rank });
        return;
      }
      case 'setSound':
        await this.deps.setSound(raw.enabled);
        return;
    }
  }
}

function summarize(raw: unknown): string {
  const type = (raw as { type?: unknown } | null)?.type;
  return typeof type === 'string' ? `type ${JSON.stringify(type.slice(0, 40))}` : typeof raw;
}
