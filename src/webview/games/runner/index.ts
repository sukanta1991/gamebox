import '../../shell/styles.css';
import { runGame } from '../../shell/Shell';
import { WORLD_HEIGHT, WORLD_WIDTH } from './config';
import { RunnerGame } from './RunnerGame';

runGame({
  title: 'The Runner',
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  actionLabels: { jump: 'Jump', duck: 'Duck', pause: 'Pause' },
  create: () => new RunnerGame(),
});
