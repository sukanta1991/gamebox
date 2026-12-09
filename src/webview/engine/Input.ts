/** Action name → `KeyboardEvent.code` values. Prefix actions (e.g. `p2.jump`) for extra local players. */
export type KeyMap = Readonly<Record<string, readonly string[]>>;

export interface KeyEventLike {
  readonly code: string;
  readonly repeat: boolean;
  preventDefault(): void;
}

/** Maps physical keys to game actions and reports only press/release transitions. */
export class Input {
  private codeToActions = new Map<string, readonly string[]>();
  private readonly heldCodes = new Set<string>();
  private readonly heldActions = new Map<string, number>();

  constructor(
    keymap: KeyMap,
    private readonly onAction: (action: string, pressed: boolean) => void,
  ) {
    this.setKeymap(keymap);
  }

  setKeymap(keymap: KeyMap): void {
    this.releaseAll();
    const map = new Map<string, string[]>();
    for (const [action, codes] of Object.entries(keymap)) {
      for (const code of codes) {
        map.set(code, [...(map.get(code) ?? []), action]);
      }
    }
    this.codeToActions = map;
  }

  actionsFor(code: string): readonly string[] {
    return this.codeToActions.get(code) ?? [];
  }

  isPressed(action: string): boolean {
    return (this.heldActions.get(action) ?? 0) > 0;
  }

  /** Returns true if the key is mapped (and its default browser behaviour was prevented). */
  keyDown(event: KeyEventLike): boolean {
    const actions = this.actionsFor(event.code);
    if (actions.length === 0) {
      return false;
    }
    event.preventDefault();
    if (event.repeat || this.heldCodes.has(event.code)) {
      return true;
    }
    this.heldCodes.add(event.code);
    for (const action of actions) {
      const count = (this.heldActions.get(action) ?? 0) + 1;
      this.heldActions.set(action, count);
      if (count === 1) {
        this.onAction(action, true);
      }
    }
    return true;
  }

  keyUp(event: KeyEventLike): boolean {
    const actions = this.actionsFor(event.code);
    if (actions.length === 0) {
      return false;
    }
    event.preventDefault();
    if (!this.heldCodes.delete(event.code)) {
      return true;
    }
    for (const action of actions) {
      const count = (this.heldActions.get(action) ?? 0) - 1;
      this.heldActions.set(action, Math.max(count, 0));
      if (count === 0) {
        this.onAction(action, false);
      }
    }
    return true;
  }

  releaseAll(): void {
    this.heldCodes.clear();
    for (const [action, count] of this.heldActions) {
      if (count > 0) {
        this.onAction(action, false);
      }
    }
    this.heldActions.clear();
  }
}

const KEY_NAMES: Readonly<Record<string, string>> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  Space: 'Space',
};

export function formatKey(code: string): string {
  return KEY_NAMES[code] ?? code.replace(/^(Key|Digit|Numpad)/, '');
}
