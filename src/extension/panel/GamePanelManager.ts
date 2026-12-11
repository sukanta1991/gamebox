import * as vscode from 'vscode';
import type { HostMessage } from '../../shared/messages';
import type { GameManifest, GameView } from '../../shared/types';
import { readSettings } from '../config/Config';
import type { ScoreStore } from '../storage/ScoreStore';
import { GameSession } from './GameSession';
import { renderHtml } from './html';

const VIEW_TYPE = 'gamebox.game';

/** Owns one webview panel per game; opening an already-open game reveals it. */
export class GamePanelManager implements vscode.Disposable {
  private readonly panels = new Map<string, vscode.WebviewPanel>();
  private readonly webviewRoot: vscode.Uri;
  private readonly iconPath: { light: vscode.Uri; dark: vscode.Uri };

  constructor(
    extensionUri: vscode.Uri,
    private readonly scores: ScoreStore,
    private readonly log: vscode.LogOutputChannel,
  ) {
    this.webviewRoot = vscode.Uri.joinPath(extensionUri, 'dist', 'webview');
    this.iconPath = {
      light: vscode.Uri.joinPath(extensionUri, 'media', 'gamebox-light.svg'),
      dark: vscode.Uri.joinPath(extensionUri, 'media', 'gamebox-dark.svg'),
    };
  }

  open(game: GameManifest, view: GameView = 'menu'): void {
    const existing = this.panels.get(game.id);
    if (existing) {
      existing.reveal();
      if (view !== 'menu') {
        this.post(game.id, { type: 'showView', view });
      }
      return;
    }

    const panel = vscode.window.createWebviewPanel(VIEW_TYPE, game.title, vscode.ViewColumn.Active, {
      enableScripts: true,
      localResourceRoots: [this.webviewRoot],
      retainContextWhenHidden: false,
    });
    panel.iconPath = this.iconPath;
    const session = new GameSession({
      game,
      scores: this.scores,
      readSettings: () => readSettings(game),
      setSound: (enabled) =>
        vscode.workspace.getConfiguration('gamebox').update('sound.enabled', enabled, vscode.ConfigurationTarget.Global),
      setOption: (option, value) =>
        vscode.workspace.getConfiguration('gamebox').update(`${game.id}.${option}`, value, vscode.ConfigurationTarget.Global),
      post: (message) => this.post(game.id, message),
      warn: (message) => this.log.warn(message),
    });
    panel.webview.onDidReceiveMessage((message: unknown) =>
      session.handle(message).catch((error: unknown) => this.log.error(`Error handling message from ${game.id}: ${String(error)}`)),
    );
    panel.webview.html = renderHtml({ webview: panel.webview, webviewRoot: this.webviewRoot, game, view });
    panel.onDidDispose(() => this.panels.delete(game.id));
    this.panels.set(game.id, panel);
    this.log.info(`Opened ${game.id} (${view})`);
  }

  openGameIds(): string[] {
    return [...this.panels.keys()];
  }

  post(gameId: string, message: HostMessage): void {
    this.panels
      .get(gameId)
      ?.webview.postMessage(message)
      .then(undefined, (error: unknown) => this.log.warn(`Failed to post ${message.type} to ${gameId}: ${String(error)}`));
  }

  dispose(): void {
    for (const panel of this.panels.values()) {
      panel.dispose();
    }
    this.panels.clear();
  }
}
