import type { GameManifestSource } from '../../../shared/types';

export const manifest: GameManifestSource = {
  id: 'runner',
  title: 'The Runner',
  description: 'Jump over walls and duck under rockets.',
  icon: 'rocket',
  actions: ['jump', 'duck', 'pause'],
  modes: ['single'],
};
