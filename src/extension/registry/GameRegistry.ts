import type { GameManifest } from '../../shared/types';

const GAMES: readonly GameManifest[] = [
  {
    id: 'runner',
    title: 'The Runner',
    description: 'Jump over walls and duck under rockets.',
    icon: 'rocket',
    script: 'runner.js',
    style: 'runner.css',
    actions: ['jump', 'duck', 'pause'],
    modes: ['single'],
  },
];

export function allGames(): readonly GameManifest[] {
  return GAMES;
}

export function getGame(id: string): GameManifest | undefined {
  return GAMES.find((game) => game.id === id);
}
