import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { allGames, getGame } from '../../src/extension/registry/GameRegistry';

interface SettingSchema {
  readonly type?: string;
  readonly default?: unknown;
  readonly enum?: readonly unknown[];
  readonly minimum?: number;
  readonly maximum?: number;
}

const root = new URL('../../', import.meta.url);
const packageJson = JSON.parse(readFileSync(new URL('package.json', root), 'utf8')) as {
  contributes: { configuration: { properties: Record<string, SettingSchema> } };
};
const settings = packageJson.contributes.configuration.properties;
const gamesDir = new URL('src/webview/games/', root);

describe('game registry', () => {
  it('has unique ids and derives bundle names from them', () => {
    const ids = allGames().map((game) => game.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const game of allGames()) {
      expect(game.script).toBe(`${game.id}.js`);
      expect(game.style).toBe(`${game.id}.css`);
      expect(getGame(game.id)).toBe(game);
    }
  });

  it('registers every game folder, and every game has a folder entry point', () => {
    const folders = readdirSync(gamesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(new URL(`${entry.name}/index.ts`, gamesDir)))
      .map((entry) => entry.name)
      .sort();
    expect(allGames().map((game) => game.id).sort()).toEqual(folders);
  });

  it.each(allGames().map((game) => [game.id, game] as const))('%s has a default key setting for every action', (_id, game) => {
    expect(game.actions).toContain('pause');
    for (const action of game.actions) {
      const setting = settings[`gamebox.${game.id}.keys.${action}`];
      expect(setting, action).toBeDefined();
      expect(Array.isArray(setting.default) && setting.default.length > 0, action).toBe(true);
    }
  });

  it.each(allGames().map((game) => [game.id, game] as const))('%s options match their settings', (_id, game) => {
    for (const option of game.options ?? []) {
      expect(option.id).not.toBe('keys');
      const setting = settings[`gamebox.${game.id}.${option.id}`];
      expect(setting, option.id).toBeDefined();
      expect(option.values).toContain(setting.default);
      if (setting.enum) {
        expect(setting.enum).toEqual(option.values);
      } else {
        const range = Array.from({ length: (setting.maximum ?? 0) - (setting.minimum ?? 0) + 1 }, (_, i) => (setting.minimum ?? 0) + i);
        expect(option.values).toEqual(range);
      }
    }
  });
});
