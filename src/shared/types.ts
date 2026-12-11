export type GameMode = 'single' | 'local-multiplayer';

export type GameView = 'menu' | 'leaderboard';

export type GameOptionValue = string | number;

/** A player-selectable game option, persisted as `gamebox.<gameId>.<id>`. */
export interface GameOptionManifest {
  readonly id: string;
  readonly values: readonly GameOptionValue[];
}

export interface GameManifest {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  /** Codicon id shown in the sidebar and quick pick. */
  readonly icon: string;
  /** Bundle file name inside `dist/webview`. */
  readonly script: string;
  readonly style?: string;
  /** Actions with configurable keys, read from `gamebox.<id>.keys.<action>`. */
  readonly actions: readonly string[];
  readonly modes: readonly GameMode[];
  readonly options?: readonly GameOptionManifest[];
}

/** What a game folder's `manifest.ts` declares; the registry derives the bundle file names from `id`. */
export type GameManifestSource = Omit<GameManifest, 'script' | 'style'>;

export interface ScoreEntry {
  readonly name: string;
  readonly score: number;
  /** ISO 8601 timestamp. */
  readonly at: string;
  /** Game mode the score was set in, e.g. `L5 Box`. */
  readonly detail?: string;
}

export interface GameSettings {
  readonly soundEnabled: boolean;
  readonly keys: Readonly<Record<string, readonly string[]>>;
  readonly options: Readonly<Record<string, GameOptionValue>>;
}
