import type { SyncedMemento } from '../../src/extension/storage/ScoreStore';

export class FakeMemento implements SyncedMemento {
  readonly data = new Map<string, unknown>();
  syncedKeys: readonly string[] = [];

  get<T>(key: string): T | undefined {
    return this.data.get(key) as T | undefined;
  }

  async update(key: string, value: unknown): Promise<void> {
    if (value === undefined) {
      this.data.delete(key);
    } else {
      this.data.set(key, structuredClone(value));
    }
  }

  setKeysForSync(keys: readonly string[]): void {
    this.syncedKeys = keys;
  }
}
