import * as vscode from 'vscode';
import type { GameManifest } from '../shared/types';
import { isStatusBarEnabled, readSettings } from './config/Config';
import { GamePanelManager } from './panel/GamePanelManager';
import { allGames, getGame } from './registry/GameRegistry';
import { ScoreStore } from './storage/ScoreStore';
import { GamesTreeProvider } from './ui/GamesTreeProvider';
import { StatusBar } from './ui/StatusBar';

export interface TestApi {
  readonly scores: ScoreStore;
}

export function activate(context: vscode.ExtensionContext): TestApi | undefined {
  const log = vscode.window.createOutputChannel('GameBox', { log: true });
  const scores = new ScoreStore(context.globalState);
  const panels = new GamePanelManager(context.extensionUri, scores, log);
  const statusBar = new StatusBar(isStatusBarEnabled());

  async function resolveGame(arg: unknown, placeHolder: string): Promise<GameManifest | undefined> {
    if (arg !== undefined) {
      const id = gameIdOf(arg);
      const game = id === undefined ? undefined : getGame(id);
      if (!game) {
        log.warn(`Unknown game: ${String(id)}`);
      }
      return game;
    }
    const picked = await vscode.window.showQuickPick(
      allGames().map((game) => ({ label: `$(${game.icon}) ${game.title}`, detail: game.description, game })),
      { placeHolder },
    );
    return picked?.game;
  }

  async function resetHighScores(): Promise<void> {
    const picked = await vscode.window.showQuickPick(
      [{ label: 'All games', gameId: undefined as string | undefined }, ...allGames().map((g) => ({ label: g.title, gameId: g.id }))],
      { placeHolder: 'Reset high scores for' },
    );
    if (!picked) {
      return;
    }
    const target = picked.gameId === undefined ? 'all games' : picked.label;
    const confirm = await vscode.window.showWarningMessage(
      `Reset high scores for ${target}? This cannot be undone.`,
      { modal: true },
      'Reset',
    );
    if (confirm !== 'Reset') {
      return;
    }
    await scores.reset(picked.gameId);
    for (const gameId of panels.openGameIds()) {
      panels.post(gameId, { type: 'scoresUpdated', scores: scores.get(gameId) });
    }
    log.info(`Reset high scores for ${target}`);
  }

  context.subscriptions.push(
    log,
    panels,
    statusBar,
    vscode.window.registerTreeDataProvider('gamebox.games', new GamesTreeProvider()),
    vscode.commands.registerCommand('gamebox.open', async (arg?: unknown) => {
      const game = await resolveGame(arg, 'Select a game to play');
      if (game) {
        panels.open(game);
      }
    }),
    vscode.commands.registerCommand('gamebox.openRunner', () => vscode.commands.executeCommand('gamebox.open', 'runner')),
    vscode.commands.registerCommand('gamebox.showHighScores', async (arg?: unknown) => {
      const game = await resolveGame(arg, 'Show high scores for');
      if (game) {
        panels.open(game, 'leaderboard');
      }
    }),
    vscode.commands.registerCommand('gamebox.resetHighScores', resetHighScores),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('gamebox.statusBar.enabled')) {
        statusBar.setVisible(isStatusBarEnabled());
      }
      if (!event.affectsConfiguration('gamebox')) {
        return;
      }
      for (const gameId of panels.openGameIds()) {
        const game = getGame(gameId);
        if (game) {
          panels.post(gameId, { type: 'settingsChanged', settings: readSettings(game) });
        }
      }
    }),
  );

  // Internals are exported only to the integration tests, never to other extensions in normal use.
  return context.extensionMode === vscode.ExtensionMode.Test ? { scores } : undefined;
}

export function deactivate(): void {}

/** Tree item clicks pass the game id; inline view actions pass the tree element itself. */
function gameIdOf(arg: unknown): string | undefined {
  if (typeof arg === 'string') {
    return arg;
  }
  const id = (arg as { id?: unknown } | null)?.id;
  return typeof id === 'string' ? id : undefined;
}
