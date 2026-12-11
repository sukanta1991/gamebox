import type { GameManifest, GameManifestSource } from '../../shared/types';
import { manifest as runner } from '../../webview/games/runner/manifest';
import { manifest as snake } from '../../webview/games/snake/manifest';

const SOURCES: readonly GameManifestSource[] = [runner, snake];

const GAMES: readonly GameManifest[] = SOURCES.map((game) => ({ ...game, script: `${game.id}.js`, style: `${game.id}.css` }));

export function allGames(): readonly GameManifest[] {
  return GAMES;
}

export function getGame(id: string): GameManifest | undefined {
  return GAMES.find((game) => game.id === id);
}
