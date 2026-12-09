import * as vscode from 'vscode';
import type { TestApi } from '../../src/extension/extension';
import { EXTENSION_ID } from './helpers';

type Window = typeof vscode.window;

describe('high scores', () => {
  let api: TestApi;
  const original = { showQuickPick: vscode.window.showQuickPick, showWarningMessage: vscode.window.showWarningMessage };

  before(async () => {
    const exported = await vscode.extensions.getExtension<TestApi>(EXTENSION_ID)?.activate();
    if (!exported) {
      throw new Error('Test API not exported in test mode');
    }
    api = exported;
  });

  afterEach(async () => {
    Object.assign(vscode.window, original);
    await api.scores.reset();
    await vscode.commands.executeCommand('workbench.action.closeAllEditors');
  });

  function answer(pick: (items: readonly { label: string }[]) => { label: string } | undefined, confirm: string | undefined) {
    const window = vscode.window as { -readonly [K in keyof Window]: Window[K] };
    window.showQuickPick = (async (items: readonly { label: string }[]) => pick(await items)) as unknown as Window['showQuickPick'];
    window.showWarningMessage = (async () => confirm) as Window['showWarningMessage'];
  }

  it('resets the chosen game after confirmation', async () => {
    await api.scores.add('runner', 'Ada', 120);
    answer((items) => items.find((item) => item.label === 'The Runner'), 'Reset');
    await vscode.commands.executeCommand('gamebox.resetHighScores');
    if (api.scores.get('runner').length !== 0) {
      throw new Error('Scores were not reset');
    }
  });

  it('keeps scores when the confirmation is dismissed', async () => {
    await api.scores.add('runner', 'Ada', 120);
    answer((items) => items[0], undefined);
    await vscode.commands.executeCommand('gamebox.resetHighScores');
    if (api.scores.get('runner').length !== 1) {
      throw new Error('Scores were reset without confirmation');
    }
  });
});
