import * as vscode from 'vscode';
import type { GameManifest, GameView } from '../../shared/types';

export interface HtmlOptions {
  readonly webview: vscode.Webview;
  readonly webviewRoot: vscode.Uri;
  readonly game: GameManifest;
  readonly view: GameView;
}

export function renderHtml({ webview, webviewRoot, game, view }: HtmlOptions): string {
  const nonce = createNonce();
  const csp = [
    "default-src 'none'",
    `script-src 'nonce-${nonce}'`,
    `style-src ${webview.cspSource}`,
    `img-src ${webview.cspSource} data:`,
    `font-src ${webview.cspSource}`,
    "media-src 'none'",
  ].join('; ');
  const asset = (file: string) => escapeHtml(webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, file)).toString());
  const style = game.style ? `<link rel="stylesheet" href="${asset(game.style)}">` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(game.title)}</title>
  ${style}
</head>
<body data-game="${escapeHtml(game.id)}" data-view="${escapeHtml(view)}">
  <div id="app"></div>
  <script nonce="${nonce}" src="${asset(game.script)}"></script>
</body>
</html>`;
}

function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
