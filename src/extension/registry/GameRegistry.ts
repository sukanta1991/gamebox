import type { GameManifest, GameManifestSource } from '../../shared/types';
import { manifest as debugDash } from '../../webview/games/debugdash/manifest';
import { manifest as pong } from '../../webview/games/pong/manifest';
import { manifest as runner } from '../../webview/games/runner/manifest';
import { manifest as snake } from '../../webview/games/snake/manifest';

const SOURCES: readonly GameManifestSource[] = [runner, snake, pong, debugDash];

const GAMES: readonly GameManifest[] = SOURCES.map((game) => ({ ...game, script: `${game.id}.js`, style: `${game.id}.css` }));

export function allGames(): readonly GameManifest[] {
  return GAMES;
}

export function getGame(id: string): GameManifest | undefined {
  return GAMES.find((game) => game.id === id);
}
