import '../../shell/styles.css';
import { runGame } from '../../shell/Shell';
import { HEIGHT, WIDTH } from './config';
import { DebugDashGame } from './DebugDashGame';
import {
  DEBUG_DASH_DIFFICULTIES,
  DEBUG_DASH_MAZES,
  type DebugDashDifficulty,
  type DebugDashMaze,
  DIFFICULTY_LABELS,
  manifest,
  MAZE_LABELS,
} from './manifest';

runGame({
  title: manifest.title,
  width: WIDTH,
  height: HEIGHT,
  actionLabels: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', pause: 'Pause' },
  options: [
    {
      id: 'difficulty',
      label: 'Difficulty',
      values: DEBUG_DASH_DIFFICULTIES,
      format: (value) => DIFFICULTY_LABELS[value as DebugDashDifficulty],
    },
    { id: 'maze', label: 'First maze', values: DEBUG_DASH_MAZES, format: (value) => MAZE_LABELS[value as DebugDashMaze] },
  ],
  hudPlacement: 'above',
  create: () => new DebugDashGame(),
});
