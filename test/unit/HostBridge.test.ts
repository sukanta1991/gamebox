import { describe, expect, it } from 'vitest';
import { HostBridge, type VsCodeApi, type WebviewState } from '../../src/webview/engine/HostBridge';
import type { HostMessage } from '../../src/shared/messages';

class FakeApi implements VsCodeApi<WebviewState> {
  readonly sent: unknown[] = [];
  private stored: WebviewState | undefined;

  postMessage(message: unknown): void {
    this.sent.push(message);
  }

  getState(): WebviewState | undefined {
    return this.stored;
  }

  setState(state: WebviewState): WebviewState {
    this.stored = state;
    return state;
  }
}

function setup() {
  const api = new FakeApi();
  const target = new EventTarget();
  const bridge = new HostBridge(api, target);
  const emit = (data: unknown) => target.dispatchEvent(new MessageEvent('message', { data }));
  return { api, bridge, emit };
}

describe('HostBridge', () => {
  it('posts webview messages through the VS Code API', () => {
    const { api, bridge } = setup();
    bridge.post({ type: 'ready' });
    expect(api.sent).toEqual([{ type: 'ready' }]);
  });

  it('dispatches host messages by type until unsubscribed', () => {
    const { bridge, emit } = setup();
    const views: string[] = [];
    const off = bridge.on('showView', (message) => views.push(message.view));
    const scores: HostMessage[] = [];
    bridge.on('scoresUpdated', (message) => scores.push(message));

    emit({ type: 'showView', view: 'leaderboard' });
    emit({ type: 'scoresUpdated', scores: [] });
    off();
    emit({ type: 'showView', view: 'menu' });
    emit(null);
    emit({ type: 42 });

    expect(views).toEqual(['leaderboard']);
    expect(scores).toHaveLength(1);
  });

  it('persists webview state', () => {
    const { bridge } = setup();
    expect(bridge.state).toBeUndefined();
    bridge.state = { view: 'leaderboard' };
    expect(bridge.state).toEqual({ view: 'leaderboard' });
  });
});
