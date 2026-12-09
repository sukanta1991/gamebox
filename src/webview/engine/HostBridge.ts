import type { HostMessage, MessageOfType, WebviewMessage } from '../../shared/messages';
import type { GameView } from '../../shared/types';

export interface VsCodeApi<S> {
  postMessage(message: unknown): void;
  getState(): S | undefined;
  setState(state: S): S;
}

declare function acquireVsCodeApi<S>(): VsCodeApi<S>;

export interface WebviewState {
  readonly view: GameView;
}

type AnyHandler = (message: HostMessage) => void;

/** Typed wrapper around the webview's VS Code API and the host's `message` events. */
export class HostBridge {
  private readonly handlers = new Map<string, Set<AnyHandler>>();

  constructor(
    private readonly api: VsCodeApi<WebviewState>,
    target: Pick<EventTarget, 'addEventListener'>,
  ) {
    target.addEventListener('message', (event) => this.dispatch((event as MessageEvent<unknown>).data));
  }

  post(message: WebviewMessage): void {
    this.api.postMessage(message);
  }

  /** Subscribes to one host message type; returns an unsubscribe function. */
  on<T extends HostMessage['type']>(type: T, handler: (message: MessageOfType<HostMessage, T>) => void): () => void {
    let set = this.handlers.get(type);
    if (!set) {
      set = new Set();
      this.handlers.set(type, set);
    }
    const anyHandler = handler as AnyHandler;
    set.add(anyHandler);
    return () => set.delete(anyHandler);
  }

  get state(): WebviewState | undefined {
    return this.api.getState();
  }

  set state(state: WebviewState) {
    this.api.setState(state);
  }

  private dispatch(data: unknown): void {
    const type = (data as { type?: unknown } | null)?.type;
    if (typeof type === 'string') {
      this.handlers.get(type)?.forEach((handler) => handler(data as HostMessage));
    }
  }
}

let bridge: HostBridge | undefined;

/** `acquireVsCodeApi` may be called only once per webview, so the bridge is a singleton. */
export function getHostBridge(): HostBridge {
  bridge ??= new HostBridge(acquireVsCodeApi<WebviewState>(), window);
  return bridge;
}
