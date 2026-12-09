import type { AudioSynth, SoundName } from '../../engine/AudioSynth';
import type { Game, GameContext } from '../../engine/Game';
import { SpriteCache } from '../../engine/Sprites';
import type { ThemeInfo } from '../../engine/Theme';
import { GROUND_Y, NIGHT_STEPS, RUNNER, RUNNER_X } from './config';
import { buildPalettes, hasDayNight, type RunnerPalette } from './palettes';
import { Scenery } from './Scenery';
import { spriteRows, type SpriteKey } from './sprites';
import { RunnerWorld, type WorldEvent } from './World';

const SOUNDS: Readonly<Record<WorldEvent, SoundName>> = {
  jump: 'jump',
  duck: 'duck',
  milestone: 'milestone',
  rocket: 'rocket',
  hit: 'hit',
};

export class RunnerGame implements Game {
  private context!: GameContext;
  private world!: RunnerWorld;
  private scenery!: Scenery;
  private palettes: readonly RunnerPalette[] = [];
  private readonly sprites = new SpriteCache<SpriteKey>(spriteRows);

  init(context: GameContext): void {
    this.context = context;
    const audio: AudioSynth = context.audio;
    this.world = new RunnerWorld(
      context.rng,
      { reducedMotion: context.reducedMotion, dayNight: hasDayNight(context.theme.kind) },
      (event) => audio.play(SOUNDS[event]),
    );
    this.scenery = new Scenery(context.rng);
    this.palettes = buildPalettes(context.theme.kind);
  }

  get score(): number {
    return this.world.score;
  }

  get isOver(): boolean {
    return this.world.isOver;
  }

  get scoreFlash(): boolean {
    return this.world.flashMs > 0 && Math.floor(this.world.flashMs / 150) % 2 === 0;
  }

  reset(): void {
    this.world.reset();
    this.scenery.reset();
  }

  update(dtMs: number): void {
    this.world.update(dtMs);
    if (!this.world.isOver) {
      this.scenery.update(this.world.lastShift);
    }
  }

  render(alpha: number): void {
    const { ctx } = this.context;
    const world = this.world;
    const palette = this.palettes[Math.min(this.palettes.length - 1, Math.round(world.night * NIGHT_STEPS))];
    const lag = world.isOver ? 0 : (1 - alpha) * world.lastShift;

    this.scenery.render(ctx, palette, world.night, lag, this.sprites);

    for (const obstacle of world.obstacles) {
      if (obstacle.active) {
        ctx.drawImage(this.sprites.get(obstacle.sprite(world.timeMs), palette), Math.round(obstacle.x + lag), obstacle.top);
      }
    }

    const particles = world.particles;
    for (let i = 0; i < particles.capacity; i++) {
      if (particles.isActive(i)) {
        const dust = particles.kind(i) === 'dust';
        const size = dust ? 1 : 2;
        ctx.globalAlpha = particles.fade(i);
        ctx.fillStyle = dust ? palette.dust : palette.exhaust;
        ctx.fillRect(Math.round(particles.x[i]), Math.round(particles.y[i]), size, size);
      }
    }
    ctx.globalAlpha = 1;

    const runner = world.runner;
    const height = world.isOver ? runner.height : runner.previousHeight + (runner.height - runner.previousHeight) * alpha;
    const spriteHeight = runner.state === 'duck' ? RUNNER.duckHeight : RUNNER.standHeight;
    ctx.drawImage(this.sprites.get(runner.sprite(), palette), RUNNER_X, Math.round(GROUND_Y - height - spriteHeight));
  }

  onAction(action: string, pressed: boolean): void {
    if (action === 'jump') {
      this.world.jump(pressed);
    } else if (action === 'duck') {
      this.world.duck(pressed);
    }
  }

  onThemeChange(theme: ThemeInfo): void {
    this.palettes = buildPalettes(theme.kind);
    this.world.setDayNight(hasDayNight(theme.kind));
  }

  dispose(): void {}
}
