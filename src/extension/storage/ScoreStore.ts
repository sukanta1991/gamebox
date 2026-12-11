import { sanitizeDetail, sanitizeName } from '../../shared/scoring';
import type { ScoreEntry } from '../../shared/types';

export const SCORES_KEY = 'gamebox.scores.v1';
export const LAST_INITIALS_KEY = 'gamebox.lastInitials';
export const MAX_SCORES = 10;

/** The subset of `ExtensionContext.globalState` used here; keeps the store unit-testable without VS Code. */
export interface SyncedMemento {
  get<T>(key: string): T | undefined;
  update(key: string, value: unknown): PromiseLike<void>;
  setKeysForSync(keys: readonly string[]): void;
}

type ScoreTable = Record<string, ScoreEntry[]>;

export class ScoreStore {
  constructor(private readonly memento: SyncedMemento) {
    memento.setKeysForSync([SCORES_KEY, LAST_INITIALS_KEY]);
  }

  get(gameId: string): ScoreEntry[] {
    return normalize(this.table()[gameId]);
  }

  qualifies(gameId: string, score: number): boolean {
    if (!Number.isSafeInteger(score) || score <= 0) {
      return false;
    }
    const scores = this.get(gameId);
    return scores.length < MAX_SCORES || score > scores[MAX_SCORES - 1].score;
  }

  /** Returns the 1-based rank of the new entry, or `undefined` when it does not make the table. */
  async add(
    gameId: string,
    rawName: string,
    score: number,
    at: Date = new Date(),
    rawDetail?: string,
  ): Promise<number | undefined> {
    const name = sanitizeName(rawName);
    if (name === undefined || !this.qualifies(gameId, score)) {
      return undefined;
    }
    const detail = rawDetail === undefined ? undefined : sanitizeDetail(rawDetail);
    const entry: ScoreEntry = { name, score, at: at.toISOString(), ...(detail === undefined ? {} : { detail }) };
    const scores = normalize([...this.get(gameId), entry]);
    await this.memento.update(SCORES_KEY, { ...this.table(), [gameId]: scores });
    await this.memento.update(LAST_INITIALS_KEY, name);
    return scores.indexOf(entry) + 1;
  }

  async reset(gameId?: string): Promise<void> {
    if (gameId === undefined) {
      await this.memento.update(SCORES_KEY, undefined);
      return;
    }
    const table = this.table();
    delete table[gameId];
    await this.memento.update(SCORES_KEY, table);
  }

  lastInitials(): string {
    const stored = this.memento.get<unknown>(LAST_INITIALS_KEY);
    return (typeof stored === 'string' && sanitizeName(stored)) || '';
  }

  private table(): ScoreTable {
    const stored = this.memento.get<unknown>(SCORES_KEY);
    return stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...(stored as ScoreTable) } : {};
  }
}

/** Drops malformed entries (synced storage can hold anything), sorts best-first with earlier ties first, caps the list. */
function normalize(entries: unknown): ScoreEntry[] {
  if (!Array.isArray(entries)) {
    return [];
  }
  return entries
    .filter(isScoreEntry)
    .sort((a, b) => b.score - a.score || a.at.localeCompare(b.at))
    .slice(0, MAX_SCORES);
}

function isScoreEntry(value: unknown): value is ScoreEntry {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const entry = value as Partial<ScoreEntry>;
  return (
    typeof entry.name === 'string' &&
    sanitizeName(entry.name) === entry.name &&
    typeof entry.score === 'number' &&
    Number.isSafeInteger(entry.score) &&
    entry.score > 0 &&
    typeof entry.at === 'string' &&
    !Number.isNaN(Date.parse(entry.at)) &&
    (entry.detail === undefined || (typeof entry.detail === 'string' && sanitizeDetail(entry.detail) === entry.detail))
  );
}
