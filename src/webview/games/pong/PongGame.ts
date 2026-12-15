import type { GameOptionValue } from '../../../shared/types';
import type { Game, GameContext } from '../../engine/Game';
import { createRng, type Rng } from '../../engine/Rng';
import type { ThemeInfo } from '../../engine/Theme';
import {
  BALL_SIZE,
  BLINK_PERIOD_MS,
  CPU_X,
  FIELD_BOTTOM,
  FIELD_TOP,
  HEIGHT,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PLAYER_X,
  POWERUP_SIZE,
  RALLY_BONUS_MIN_HITS,
  WIDTH,
  type PowerupType,
} from './config';
import { DEFAULT_THEME_MODE, toPongOptions, type PongThemeMode } from './manifest';
import { buildPalette, type PongPalette } from './palette';
import { Sparks } from './particles';
import { Shake } from './shake';
import { SOUNDS } from './sounds';
import { Trail } from './trail';
import { PongWorld, type PongEvent } from './World';

/** 3x5 digit glyphs, one string per row. */
const DIGITS: readonly (readonly string[])[] = [
  ['111', '101', '101', '101', '111'],
  ['010', '110', '010', '010', '111'],
  ['111', '001', '111', '100', '111'],
  ['111', '001', '111', '001', '111'],
  ['101', '101', '111', '001', '001'],
  ['111', '100', '111', '001', '111'],
  ['111', '100', '111', '101', '111'],
  ['111', '001', '010', '010', '010'],
  ['111', '101', '111', '101', '111'],
  ['111', '101', '111', '001', '111'],
];
const GLYPH_WIDTH = 3;
const GLYPH_HEIGHT = 5;
const GLYPH_ADVANCE = GLYPH_WIDTH + 1;
const SCORE_Y = 2;
const SCORE_GAP = 8;
const NET_DASH = 3;
const RALLY_Y = FIELD_TOP + 2;

const MAX_SPARKS = 48;
const TRAIL_LENGTH = 10;
const TRAIL_AGE_MS = 180;
const TRAIL_SAMPLE_MS = 12;
const HIT_MS = 160;
const POP_MS = 280;
const SHAKE_MS = 240;
const SHAKE_AMPLITUDE = 1.6;
const GHOST_SCALE = 4;
const GHOST_ALPHA = 0.1;
const GLOW_BLUR = 3;
const VISUAL_SEED = 0x9e3779b1;
/** Period of the gentle pulse on the rally counter and power-up icon; disabled under reduced motion. */
const PULSE_PERIOD_MS = 360;

const TINT_INK = 0;
const TINT_ACCENT = 1;

/** Fixed, theme-independent colours for each power-up type, so they stay recognisable across themes. */
const POWERUP_COLORS: Readonly<Record<PowerupType, string>> = {
  grow: '#58e07a',
  slow: '#4fc3ff',
  fire: '#ff7a3d',
};
const FIREBALL_COLOR = POWERUP_COLORS.fire;

export class PongGame implements Game {
  private context!: GameContext;
  private world!: PongWorld;
  private palette!: PongPalette;
  private up = false;
  private down = false;
  private themeMode: PongThemeMode = DEFAULT_THEME_MODE;

  // Visual-only state: its own seeded Rng keeps the simulation's random sequence untouched.
  private readonly fxRng: Rng = createRng(VISUAL_SEED);
  private sparks!: Sparks;
  private shake!: Shake;
  private readonly trail = new Trail(TRAIL_LENGTH, TRAIL_AGE_MS);
  private trailSampleMs = 0;
  private hitPlayerMs = 0;
  private hitCpuMs = 0;
  private popPlayerMs = 0;
  private popCpuMs = 0;
  private lastPlayerScore = 0;
  private lastCpuScore = 0;
  private pulseMs = 0;

  init(context: GameContext): void {
    this.context = context;
    this.sparks = new Sparks(MAX_SPARKS, !context.reducedMotion);
    this.shake = new Shake(SHAKE_MS, SHAKE_AMPLITUDE, !context.reducedMotion);
    this.world = new PongWorld(context.rng, { reducedMotion: context.reducedMotion }, (event) => {
      context.audio.play(SOUNDS[event]);
      this.onWorldEvent(event);
    });
    this.palette = buildPalette(context.theme, this.themeMode);
  }

  get score(): number {
    return this.world.score;
  }

  get isOver(): boolean {
    return this.world.isOver;
  }

  get scoreFlash(): boolean {
    return this.world.flashMs > 0 && Math.floor(this.world.flashMs / BLINK_PERIOD_MS) % 2 === 0;
  }

  get scoreDetail(): string {
    return this.world.scoreDetail;
  }

  configure(options: Readonly<Record<string, GameOptionValue>>): void {
    const pongOptions = toPongOptions(options);
    this.world.configure(pongOptions);
    this.themeMode = pongOptions.themeMode;
    this.palette = buildPalette(this.context.theme, this.themeMode);
  }

  reset(): void {
    this.up = false;
    this.down = false;
    this.world.reset();
    this.sparks.clear();
    this.shake.reset();
    this.trail.clear();
    this.trailSampleMs = 0;
    this.hitPlayerMs = 0;
    this.hitCpuMs = 0;
    this.popPlayerMs = 0;
    this.popCpuMs = 0;
    this.lastPlayerScore = 0;
    this.lastCpuScore = 0;
    this.pulseMs = 0;
  }

  update(dtMs: number): void {
    this.world.update(dtMs);
    this.updateEffects(dtMs);
  }

  // The ball is drawn at its simulated position, so `alpha` is unused.
  render(): void {
    const { ctx } = this.context;
    const { world, palette } = this;
    const fancy = !palette.highContrast;
    ctx.fillStyle = palette.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (fancy) {
      this.drawBackdrop(ctx);
    }
    ctx.save();
    ctx.translate(this.shake.offsetX, this.shake.offsetY);
    ctx.fillStyle = palette.ink;
    this.drawCourt(ctx);
    if (fancy) {
      this.drawGhostScores(ctx);
    }
    this.drawScores(ctx);
    this.drawRally(ctx);
    this.drawTrail(ctx);
    this.drawPowerup(ctx);
    this.drawPaddle(ctx, PLAYER_X, world.playerY, palette.ink, this.hitPlayerMs, 1, world.playerPaddleHeight);
    this.drawPaddle(ctx, CPU_X, world.cpuY, palette.accent, this.hitCpuMs, -1, world.cpuPaddleHeight);
    if (world.ballVisible) {
      this.drawBall(ctx);
    }
    this.drawSparks(ctx);
    ctx.restore();
  }

  onAction(action: string, pressed: boolean): void {
    if (action === 'up') {
      this.up = pressed;
    } else if (action === 'down') {
      this.down = pressed;
    } else {
      return;
    }
    this.world.setInput(this.up, this.down);
  }

  onThemeChange(theme: ThemeInfo): void {
    this.palette = buildPalette(theme, this.themeMode);
  }

  dispose(): void {}

  private get motion(): boolean {
    return !this.context.reducedMotion;
  }

  /** Contact points are read from the world at event time; physics is never affected. */
  private onWorldEvent(event: PongEvent): void {
    if (!this.motion) {
      return;
    }
    const { world } = this;
    const y = Math.min(FIELD_BOTTOM, Math.max(FIELD_TOP, world.ballY));
    if (event === 'paddle') {
      const playerSide = world.ballX < WIDTH / 2;
      if (playerSide) {
        this.hitPlayerMs = HIT_MS;
      } else {
        this.hitCpuMs = HIT_MS;
      }
      this.burst(world.ballX, y, playerSide ? 0 : Math.PI, 0.9, 6, playerSide ? TINT_INK : TINT_ACCENT);
    } else if (event === 'wall') {
      const top = world.ballY < (FIELD_TOP + FIELD_BOTTOM) / 2;
      this.burst(world.ballX, top ? FIELD_TOP : FIELD_BOTTOM, top ? Math.PI / 2 : -Math.PI / 2, 0.8, 4, TINT_INK);
    } else if (event === 'powerup') {
      this.burst(world.ballX, y, 0, Math.PI, 10, TINT_ACCENT);
    } else {
      const playerScored = event === 'score' || event === 'win';
      this.burst(playerScored ? WIDTH : 0, y, playerScored ? Math.PI : 0, Math.PI / 2, 18, playerScored ? TINT_INK : TINT_ACCENT);
      this.shake.trigger();
      this.trail.clear();
    }
  }

  private burst(x: number, y: number, angle: number, spread: number, count: number, tint: number): void {
    if (this.palette.highContrast) {
      return;
    }
    const big = count > 8;
    this.sparks.burst(this.fxRng, {
      x,
      y,
      angle,
      spread,
      count,
      minSpeed: big ? 0.02 : 0.015,
      maxSpeed: big ? 0.09 : 0.06,
      minLifeMs: 220,
      maxLifeMs: big ? 520 : 360,
      tint,
    });
  }

  private updateEffects(dtMs: number): void {
    const { world } = this;
    if (this.motion) {
      if (world.playerScore !== this.lastPlayerScore) {
        this.popPlayerMs = POP_MS;
      }
      if (world.cpuScore !== this.lastCpuScore) {
        this.popCpuMs = POP_MS;
      }
    }
    this.lastPlayerScore = world.playerScore;
    this.lastCpuScore = world.cpuScore;
    this.hitPlayerMs = Math.max(0, this.hitPlayerMs - dtMs);
    this.hitCpuMs = Math.max(0, this.hitCpuMs - dtMs);
    this.popPlayerMs = Math.max(0, this.popPlayerMs - dtMs);
    this.popCpuMs = Math.max(0, this.popCpuMs - dtMs);
    this.pulseMs = (this.pulseMs + dtMs) % PULSE_PERIOD_MS;
    this.sparks.update(dtMs);
    this.shake.update(dtMs, this.fxRng);
    this.updateTrail(dtMs);
  }

  private updateTrail(dtMs: number): void {
    const { world } = this;
    this.trail.update(dtMs);
    if (!this.motion || this.palette.highContrast) {
      return;
    }
    if (!world.ballVisible || world.serveMs > 0 || (world.ballVx === 0 && world.ballVy === 0)) {
      this.trailSampleMs = 0;
      return;
    }
    this.trailSampleMs += dtMs;
    if (this.trailSampleMs >= TRAIL_SAMPLE_MS) {
      this.trailSampleMs %= TRAIL_SAMPLE_MS;
      this.trail.push(world.ballX, world.ballY);
    }
  }

  /** Device pixels per logical pixel, so shadow blur (which ignores transforms) scales with the canvas. */
  private pixelScale(ctx: CanvasRenderingContext2D): number {
    return typeof ctx.getTransform === 'function' ? ctx.getTransform().a : 1;
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D): void {
    const tint = ctx.createLinearGradient(0, FIELD_TOP, 0, FIELD_BOTTOM);
    tint.addColorStop(0, 'rgba(255,255,255,0.05)');
    tint.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = tint;
    ctx.fillRect(0, FIELD_TOP, WIDTH, FIELD_BOTTOM - FIELD_TOP);
    const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, HEIGHT * 0.45, WIDTH / 2, HEIGHT / 2, WIDTH * 0.62);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, `rgba(0,0,0,${this.palette.vignetteAlpha})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }

  private drawCourt(ctx: CanvasRenderingContext2D): void {
    const { palette } = this;
    for (let y = FIELD_TOP; y < FIELD_BOTTOM; y += NET_DASH * 2) {
      ctx.fillRect(WIDTH / 2 - 1, y, 1, Math.min(NET_DASH, FIELD_BOTTOM - y));
    }
    const centerY = (FIELD_TOP + FIELD_BOTTOM) / 2;
    ctx.strokeStyle = palette.ink;
    ctx.lineWidth = 1;
    ctx.globalAlpha = palette.highContrast ? 1 : 0.35;
    ctx.beginPath();
    ctx.arc(WIDTH / 2 - 0.5, centerY, 9, 0, Math.PI * 2);
    ctx.stroke();
    if (!palette.highContrast) {
      ctx.beginPath();
      ctx.roundRect(0.5, FIELD_TOP - 0.5, WIDTH - 1, FIELD_BOTTOM - FIELD_TOP + 1, 4);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Large faint numbers behind the action, one per half-court. */
  private drawGhostScores(ctx: CanvasRenderingContext2D): void {
    const { world, palette } = this;
    const centerY = (FIELD_TOP + FIELD_BOTTOM) / 2;
    ctx.globalAlpha = GHOST_ALPHA;
    this.drawGhostNumber(ctx, String(world.playerScore), WIDTH / 4, centerY, palette.ink, this.popPlayerMs);
    this.drawGhostNumber(ctx, String(world.cpuScore), (WIDTH * 3) / 4, centerY, palette.accent, this.popCpuMs);
    ctx.globalAlpha = 1;
  }

  private drawGhostNumber(ctx: CanvasRenderingContext2D, digits: string, cx: number, cy: number, color: string, popMs: number): void {
    ctx.save();
    ctx.translate(cx, cy);
    const scale = GHOST_SCALE * popScale(popMs);
    ctx.scale(scale, scale);
    ctx.fillStyle = color;
    this.drawNumber(ctx, digits, -(digits.length * GLYPH_ADVANCE - 1) / 2, -GLYPH_HEIGHT / 2);
    ctx.restore();
  }

  /** The winner's score blinks during the end-of-match pause. */
  private drawScores(ctx: CanvasRenderingContext2D): void {
    const { world, palette } = this;
    const blinkOff = world.ending && this.motion && Math.floor(world.endMs / BLINK_PERIOD_MS) % 2 === 1;
    const player = String(world.playerScore);
    ctx.fillStyle = palette.ink;
    if (!(blinkOff && world.won)) {
      const x = WIDTH / 2 - SCORE_GAP - player.length * GLYPH_ADVANCE + 1;
      this.drawPoppedNumber(ctx, player, x, world.ending ? 0 : this.popPlayerMs);
    }
    if (!(blinkOff && !world.won)) {
      this.drawPoppedNumber(ctx, String(world.cpuScore), WIDTH / 2 + SCORE_GAP, world.ending ? 0 : this.popCpuMs);
    }
  }

  private drawPoppedNumber(ctx: CanvasRenderingContext2D, digits: string, x: number, popMs: number): void {
    if (popMs <= 0) {
      this.drawNumber(ctx, digits, x, SCORE_Y);
      return;
    }
    const cx = x + (digits.length * GLYPH_ADVANCE - 1) / 2;
    const cy = SCORE_Y + GLYPH_HEIGHT / 2;
    ctx.save();
    ctx.translate(cx, cy);
    const scale = popScale(popMs);
    ctx.scale(scale, scale);
    this.drawNumber(ctx, digits, x - cx, SCORE_Y - cy);
    ctx.restore();
  }

  private drawNumber(ctx: CanvasRenderingContext2D, digits: string, x: number, y: number): void {
    for (let i = 0; i < digits.length; i++) {
      const glyph = DIGITS[Number(digits[i])];
      for (let row = 0; row < glyph.length; row++) {
        for (let col = 0; col < GLYPH_WIDTH; col++) {
          if (glyph[row][col] === '1') {
            ctx.fillRect(x + i * GLYPH_ADVANCE + col, y + row, 1, 1);
          }
        }
      }
    }
  }

  /** A small, unobtrusive hit counter once a rally runs long enough to earn a bonus; doesn't pulse under reduced motion. */
  private drawRally(ctx: CanvasRenderingContext2D): void {
    const { world, palette } = this;
    if (world.rallyHits < RALLY_BONUS_MIN_HITS) {
      return;
    }
    const digits = String(world.rallyHits);
    const scale = this.motion ? 1 + 0.12 * Math.sin((this.pulseMs / PULSE_PERIOD_MS) * Math.PI * 2) : 1;
    ctx.save();
    ctx.translate(WIDTH / 2, RALLY_Y + GLYPH_HEIGHT / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = palette.accent;
    this.drawNumber(ctx, digits, -(digits.length * GLYPH_ADVANCE - 1) / 2, -GLYPH_HEIGHT / 2);
    ctx.restore();
  }

  /** The power-up resting on the court, drawn as a small shape coloured by type; it pulses gently unless motion is reduced. */
  private drawPowerup(ctx: CanvasRenderingContext2D): void {
    const item = this.world.powerup;
    if (!item) {
      return;
    }
    const scale = this.motion ? 1 + 0.15 * Math.sin((this.pulseMs / PULSE_PERIOD_MS) * Math.PI * 2) : 1;
    const size = POWERUP_SIZE * scale;
    ctx.fillStyle = POWERUP_COLORS[item.type];
    if (item.type === 'slow') {
      ctx.beginPath();
      ctx.arc(item.x, item.y, size / 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'fire') {
      const bar = size / 3;
      ctx.fillRect(item.x - size / 2, item.y - bar / 2, size, bar);
      ctx.fillRect(item.x - bar / 2, item.y - size / 2, bar, size);
    } else {
      ctx.fillRect(item.x - size / 2, item.y - size / 2, size, size);
    }
  }

  private drawTrail(ctx: CanvasRenderingContext2D): void {
    if (this.trail.size === 0 || !this.world.ballVisible) {
      return;
    }
    ctx.fillStyle = this.palette.ink;
    for (let i = this.trail.size - 1; i >= 0; i--) {
      const fade = this.trail.fade(i);
      const size = BALL_SIZE * (0.35 + 0.65 * fade);
      ctx.globalAlpha = fade * 0.45;
      ctx.beginPath();
      ctx.arc(this.trail.x(i), this.trail.y(i), size / 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** `facing` is the direction toward the court: the paddle stretches that way when hit. */
  private drawPaddle(
    ctx: CanvasRenderingContext2D,
    x: number,
    centerY: number,
    color: string,
    hitMs: number,
    facing: 1 | -1,
    paddleHeight: number = PADDLE_HEIGHT,
  ): void {
    const { palette } = this;
    const hit = hitMs / HIT_MS;
    const width = PADDLE_WIDTH * (1 + 0.7 * hit);
    const height = paddleHeight * (1 - 0.1 * hit);
    const left = facing === 1 ? x : x + PADDLE_WIDTH - width;
    const top = hit > 0 ? centerY - height / 2 : Math.round(centerY - paddleHeight / 2);
    ctx.fillStyle = color;
    if (palette.highContrast) {
      ctx.fillRect(left, top, width, height);
      return;
    }
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, 1.2);
    ctx.shadowColor = color;
    ctx.shadowBlur = this.pixelScale(ctx) * GLOW_BLUR;
    ctx.fill();
    ctx.shadowBlur = 0;
    const sheen = ctx.createLinearGradient(left, 0, left + width, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0.5)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fill();
    if (hit > 0) {
      ctx.globalAlpha = hit * 0.7;
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  private drawBall(ctx: CanvasRenderingContext2D): void {
    const { world, palette } = this;
    const fire = world.activeEffects.some((effect) => effect.type === 'fire');
    const color = fire ? FIREBALL_COLOR : palette.ink;
    if (!palette.highContrast) {
      const halo = ctx.createRadialGradient(world.ballX, world.ballY, 0, world.ballX, world.ballY, BALL_SIZE * 2.5);
      halo.addColorStop(0, 'rgba(255,255,255,0.35)');
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(world.ballX - BALL_SIZE * 2.5, world.ballY - BALL_SIZE * 2.5, BALL_SIZE * 5, BALL_SIZE * 5);
      ctx.shadowColor = color;
      ctx.shadowBlur = this.pixelScale(ctx) * GLOW_BLUR;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(world.ballX, world.ballY, BALL_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  private drawSparks(ctx: CanvasRenderingContext2D): void {
    const { sparks, palette } = this;
    if (sparks.activeCount === 0) {
      return;
    }
    for (let i = 0; i < sparks.capacity; i++) {
      if (!sparks.isActive(i)) {
        continue;
      }
      ctx.globalAlpha = sparks.fade(i);
      ctx.fillStyle = sparks.tints[i] === TINT_ACCENT ? palette.accent : palette.ink;
      ctx.fillRect(sparks.x[i] - 0.5, sparks.y[i] - 0.5, 1, 1);
    }
    ctx.globalAlpha = 1;
  }
}

/** 1 at rest, swelling to 1.5 mid-pop. */
function popScale(popMs: number): number {
  return popMs <= 0 ? 1 : 1 + 0.5 * Math.sin((1 - popMs / POP_MS) * Math.PI);
}
