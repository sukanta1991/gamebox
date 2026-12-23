import * as vscode from 'vscode';
import { EXTENSION_ID, waitFor } from './helpers';

function gameTabs(title: string): vscode.Tab[] {
  return vscode.window.tabGroups.all
    .flatMap((group) => group.tabs)
    .filter((tab) => tab.input instanceof vscode.TabInputWebview && tab.label === title);
}

describe('commands', () => {
  before(async () => {
    await vscode.extensions.getExtension(EXTENSION_ID)?.activate();
  });

  afterEach(async () => {
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  it('registers every contributed command', async () => {
    const contributed: { command: string }[] = vscode.extensions.getExtension(EXTENSION_ID)?.packageJSON.contributes.commands ?? [];
    const registered = new Set(await vscode.commands.getCommands(true));
    const missing = contributed.map((c) => c.command).filter((id) => !registered.has(id));
    if (contributed.length === 0 || missing.length > 0) {
      throw new Error(`Missing commands: ${missing.join(', ') || 'none contributed'}`);
    }
  });

  it('opens a single panel per game from every entry point', async () => {
    await vscode.commands.executeCommand('gamebox.openRunner');
    await waitFor(() => gameTabs('The Runner').length === 1, 'runner panel to open');

    await vscode.commands.executeCommand('gamebox.open', 'runner');
    await vscode.commands.executeCommand('gamebox.open', { id: 'runner' });
    await vscode.commands.executeCommand('gamebox.showHighScores', 'runner');
    await vscode.commands.executeCommand('gamebox.openRunner');

    const tabs = gameTabs('The Runner');
    if (tabs.length !== 1) {
      throw new Error(`Expected 1 runner tab, found ${tabs.length}`);
    }
  });

  it('opens Snake once through the generic command', async () => {
    await vscode.commands.executeCommand('gamebox.open', 'snake');
    await waitFor(() => gameTabs('Snake').length === 1, 'snake panel to open');

    await vscode.commands.executeCommand('gamebox.open', { id: 'snake' });
    await vscode.commands.executeCommand('gamebox.showHighScores', 'snake');

    const tabs = gameTabs('Snake');
    if (tabs.length !== 1) {
      throw new Error(`Expected 1 snake tab, found ${tabs.length}`);
    }
  });

  it('opens Pong once through the generic command', async () => {
    await vscode.commands.executeCommand('gamebox.open', 'pong');
    await waitFor(() => gameTabs('Pong').length === 1, 'pong panel to open');

    await vscode.commands.executeCommand('gamebox.open', { id: 'pong' });
    await vscode.commands.executeCommand('gamebox.showHighScores', 'pong');

    const tabs = gameTabs('Pong');
    if (tabs.length !== 1) {
      throw new Error(`Expected 1 pong tab, found ${tabs.length}`);
    }
  });

  it('opens Debug Dash once through the generic command', async () => {
    await vscode.commands.executeCommand('gamebox.open', 'debugdash');
    await waitFor(() => gameTabs('Debug Dash').length === 1, 'debug dash panel to open');

    await vscode.commands.executeCommand('gamebox.open', { id: 'debugdash' });
    await vscode.commands.executeCommand('gamebox.showHighScores', 'debugdash');

    const tabs = gameTabs('Debug Dash');
    if (tabs.length !== 1) {
      throw new Error(`Expected 1 debug dash tab, found ${tabs.length}`);
    }
  });

  it('ignores unknown game ids', async () => {
    await vscode.commands.executeCommand('gamebox.open', 'no-such-game');
    await vscode.commands.executeCommand('gamebox.open', { id: 42 });
    if (vscode.window.tabGroups.all.some((group) => group.tabs.length > 0)) {
      throw new Error('Unexpected editor opened for an unknown game');
    }
  });
});
