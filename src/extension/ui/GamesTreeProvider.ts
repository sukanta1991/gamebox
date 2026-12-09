import * as vscode from 'vscode';
import type { GameManifest } from '../../shared/types';
import { allGames } from '../registry/GameRegistry';

export class GamesTreeProvider implements vscode.TreeDataProvider<GameManifest> {
  getTreeItem(game: GameManifest): vscode.TreeItem {
    const item = new vscode.TreeItem(game.title, vscode.TreeItemCollapsibleState.None);
    item.id = game.id;
    item.tooltip = game.description;
    item.iconPath = new vscode.ThemeIcon(game.icon);
    item.contextValue = 'game';
    item.command = { command: 'gamebox.open', title: `Play ${game.title}`, arguments: [game.id] };
    return item;
  }

  getChildren(element?: GameManifest): GameManifest[] {
    return element ? [] : [...allGames()];
  }
}
