export type GameMode = 'single' | 'local-multiplayer';

export type GameView = 'menu' | 'leaderboard';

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
}

export interface ScoreEntry {
  readonly name: string;
  readonly score: number;
  /** ISO 8601 timestamp. */
  readonly at: string;
}

export interface GameSettings {
  readonly soundEnabled: boolean;
  readonly keys: Readonly<Record<string, readonly string[]>>;
}
