import type { GameOptionManifest, GameOptionValue } from './types';

export function allowsOptionValue(option: GameOptionManifest, value: unknown): value is GameOptionValue {
  return (option.values as readonly unknown[]).includes(value);
}
