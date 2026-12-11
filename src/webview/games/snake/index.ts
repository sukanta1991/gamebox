import '../../shell/styles.css';
import { runGame } from '../../shell/Shell';
import { HEIGHT, WIDTH } from './config';
import { MAZE_LABELS, manifest, SNAKE_LEVELS, SNAKE_MAZES, type SnakeMaze } from './manifest';
import { SnakeGame } from './SnakeGame';

runGame({
  title: manifest.title,
  width: WIDTH,
  height: HEIGHT,
  actionLabels: { up: 'Up', down: 'Down', left: 'Left', right: 'Right', pause: 'Pause' },
  options: [
    { id: 'level', label: 'Level', values: SNAKE_LEVELS },
    { id: 'maze', label: 'Maze', values: SNAKE_MAZES, format: (value) => MAZE_LABELS[value as SnakeMaze] },
  ],
  hudPlacement: 'above',
  create: () => new SnakeGame(),
});
