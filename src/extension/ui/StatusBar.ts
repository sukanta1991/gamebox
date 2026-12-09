import * as vscode from 'vscode';

export class StatusBar implements vscode.Disposable {
  private readonly item = vscode.window.createStatusBarItem('gamebox.launcher', vscode.StatusBarAlignment.Left, -1000);

  constructor(visible: boolean) {
    this.item.name = 'GameBox';
    this.item.text = '$(play-circle) GameBox';
    this.item.tooltip = 'Play a game';
    this.item.command = 'gamebox.open';
    this.setVisible(visible);
  }

  setVisible(visible: boolean): void {
    if (visible) {
      this.item.show();
    } else {
      this.item.hide();
    }
  }

  dispose(): void {
    this.item.dispose();
  }
}
