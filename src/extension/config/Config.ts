import * as vscode from 'vscode';
import { allowsOptionValue } from '../../shared/options';
import type { GameManifest, GameOptionValue, GameSettings } from '../../shared/types';

const SECTION = 'gamebox';
const KEY_CODE_PATTERN = /^[A-Za-z0-9]{1,32}$/;
const MAX_KEYS_PER_ACTION = 8;

export function readSettings(game: GameManifest): GameSettings {
  const config = vscode.workspace.getConfiguration(SECTION);
  const keys: Record<string, readonly string[]> = {};
  for (const action of game.actions) {
    const setting = `${game.id}.keys.${action}`;
    const configured = sanitizeKeys(config.get<unknown>(setting));
    keys[action] = configured.length > 0 ? configured : sanitizeKeys(config.inspect<unknown>(setting)?.defaultValue);
  }
  const options: Record<string, GameOptionValue> = {};
  for (const option of game.options ?? []) {
    const setting = `${game.id}.${option.id}`;
    const candidates = [config.get<unknown>(setting), config.inspect<unknown>(setting)?.defaultValue];
    options[option.id] =
      candidates.find((value): value is GameOptionValue => allowsOptionValue(option, value)) ?? option.values[0];
  }
  return { soundEnabled: config.get<boolean>('sound.enabled', true), keys, options };
}

export function isStatusBarEnabled(): boolean {
  return vscode.workspace.getConfiguration(SECTION).get<boolean>('statusBar.enabled', true);
}

/** Keeps unique `KeyboardEvent.code`-like strings; settings.json is user-editable and may hold anything. */
export function sanitizeKeys(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const keys = value.filter((key): key is string => typeof key === 'string' && KEY_CODE_PATTERN.test(key));
  return [...new Set(keys)].slice(0, MAX_KEYS_PER_ACTION);
}
