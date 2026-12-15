import type { Rng } from '../../engine/Rng';
import { clampPaddleY, cpuTargetY, stepCpu } from './ai';
import {
  BALL_MAX_SPEED,
  BALL_SIZE,
  BALL_SPEED_UP,
  BALL_START_SPEED,
  CPU_PROFILES,
  CPU_X,
  FIELD_BOTTOM,
  FIELD_HEIGHT,
  FIELD_TOP,
  MATCH_END_MS,
  MAX_BOUNCE_ANGLE,
  MAX_SERVE_ANGLE,
  MAX_STEP_MS,
  PADDLE_HEIGHT,
  PADDLE_WIDTH,
  PLAYER_SPEED,
  PLAYER_X,
  POINT_SCORE,
  POWERUP_DURATION_MS,
  POWERUP_FIRE_SPEED_MULT,
  POWERUP_GROW_HEIGHT,
  POWERUP_LIFETIME_MS,
  POWERUP_MARGIN_Y,
  POWERUP_REGION_X_MAX,
  POWERUP_REGION_X_MIN,
  POWERUP_SIZE,
  POWERUP_SLOW_SPEED_MULT,
  POWERUP_SPAWN_MAX_MS,
  POWERUP_SPAWN_MIN_MS,
  POWERUP_TYPES,
  RALLY_BONUS_MIN_HITS,
  RALLY_BONUS_PER_HIT,
  SCORE_FLASH_MS,
  SERVE_DELAY_MS,
  SPIN_FACTOR,
  WIDTH,
  WIN_BONUS_PER_LEAD_POINT,
  type PowerupType,
} from './config';
import { DEFAULT_DIFFICULTY, DEFAULT_THEME_MODE, DEFAULT_WIN_SCORE, DIFFICULTY_LABELS, type PongOptions } from './manifest';

export type PongEvent = 'paddle' | 'wall' | 'score' | 'miss' | 'win' | 'lose' | 'powerup';

export interface WorldFlags {
  readonly reducedMotion: boolean;
}

const HALF_BALL = BALL_SIZE / 2;
const HALF_PADDLE = PADDLE_HEIGHT / 2;
const CENTER_X = WIDTH / 2;
const CENTER_Y = FIELD_TOP + FIELD_HEIGHT / 2;

/** Which way the ball leaves a paddle: away from the player is `1` (right), away from the CPU `-1`. */
export type Side = 1 | -1;

/** A power-up resting on the court, waiting to be collected by the ball. */
export interface PowerupItem {
  readonly x: number;
  readonly y: number;
  readonly type: PowerupType;
  /** Time left before it despawns uncollected. */
  readonly ms: number;
}

/** A currently-active power-up effect; `side` is set only for the paddle-specific `grow`. */
export interface PowerupEffect {
  readonly type: PowerupType;
  readonly side?: Side;
  readonly ms: number;
}

/** The Pong simulation, free of rendering so it can be tested and bot-played headlessly. */
export class PongWorld {
  ballX = CENTER_X;
  ballY = CENTER_Y;
  ballVx = 0;
  ballVy = 0;
  ballSpeed = BALL_START_SPEED;
  /** Paddle centres. */
  playerY = CENTER_Y;
  cpuY = CENTER_Y;
  playerScore = 0;
  cpuScore = 0;
  /** Counts down before the ball is launched; the ball rests in the centre meanwhile. */
  serveMs = 0;
  flashMs = 0;
  /** True while the final score is shown before the game is over. */
  ending = false;
  won = false;
  isOver = false;
  /** Time left in the end-of-match pause. */
  endMs = 0;
  /** Consecutive paddle hits in the current rally, by either side; resets on every point. */
  rallyHits = 0;

  private serveDir: Side = 1;
  private aimOffset = 0;
  private moveUp = false;
  private moveDown = false;
  private playerVel = 0;
  private cpuVel = 0;
  private rallyBonusTotal = 0;
  private lastHitterSide: Side | undefined;
  private growSide: Side | undefined;
  private growMs = 0;
  private slowMs = 0;
  private fireMs = 0;
  private powerupActive = false;
  private powerupX = 0;
  private powerupY = 0;
  private powerupType: PowerupType = POWERUP_TYPES[0];
  private powerupRemainingMs = 0;
  private powerupSpawnMs = 0;
  private options: PongOptions = { difficulty: DEFAULT_DIFFICULTY, winScore: DEFAULT_WIN_SCORE, themeMode: DEFAULT_THEME_MODE };
  private pending: PongOptions | undefined;
  private current: PongOptions = this.options;

  constructor(
    private readonly rng: Rng,
    private readonly flags: WorldFlags,
    private readonly onEvent: (event: PongEvent) => void = () => {},
  ) {
    this.reset();
  }

  get difficulty(): PongOptions['difficulty'] {
    return this.current.difficulty;
  }

  get winScore(): number {
    return this.current.winScore;
  }

  /** Points toward the leaderboard: 100 per player point, plus rally bonuses and a win-lead bonus. */
  get score(): number {
    const bonus = this.won ? (this.winScore - this.cpuScore) * WIN_BONUS_PER_LEAD_POINT : 0;
    return this.playerScore * POINT_SCORE + this.rallyBonusTotal + bonus;
  }

  get scoreDetail(): string {
    return `${DIFFICULTY_LABELS[this.current.difficulty]} to ${this.current.winScore}`;
  }

  get ballVisible(): boolean {
    return !this.ending;
  }

  /** `grow` makes one paddle taller for a while; this is the player's current effective height. */
  get playerPaddleHeight(): number {
    return this.growSide === 1 && this.growMs > 0 ? POWERUP_GROW_HEIGHT : PADDLE_HEIGHT;
  }

  get cpuPaddleHeight(): number {
    return this.growSide === -1 && this.growMs > 0 ? POWERUP_GROW_HEIGHT : PADDLE_HEIGHT;
  }

  /** Ball speed is scaled by this while `slow` or `fire` is active; the stored velocity vector stays the base speed. */
  get ballSpeedMultiplier(): number {
    if (this.fireMs > 0) {
      return POWERUP_FIRE_SPEED_MULT;
    }
    return this.slowMs > 0 ? POWERUP_SLOW_SPEED_MULT : 1;
  }

  /** The power-up currently resting on the court, if any. */
  get powerup(): PowerupItem | undefined {
    return this.powerupActive
      ? { x: this.powerupX, y: this.powerupY, type: this.powerupType, ms: this.powerupRemainingMs }
      : undefined;
  }

  /** Effects currently applied to the ball and/or a paddle. */
  get activeEffects(): readonly PowerupEffect[] {
    const effects: PowerupEffect[] = [];
    if (this.growMs > 0) {
      effects.push({ type: 'grow', side: this.growSide, ms: this.growMs });
    }
    if (this.slowMs > 0) {
      effects.push({ type: 'slow', ms: this.slowMs });
    }
    if (this.fireMs > 0) {
      effects.push({ type: 'fire', ms: this.fireMs });
    }
    return effects;
  }

  /** Takes effect on the next `reset()`, never mid-run. */
  configure(options: PongOptions): void {
    this.pending = options;
  }

  reset(): void {
    if (this.pending) {
      this.options = this.pending;
      this.pending = undefined;
    }
    this.current = this.options;
    this.playerScore = 0;
    this.cpuScore = 0;
    this.playerY = CENTER_Y;
    this.cpuY = CENTER_Y;
    this.flashMs = 0;
    this.ending = false;
    this.won = false;
    this.isOver = false;
    this.endMs = 0;
    this.moveUp = false;
    this.moveDown = false;
    this.rallyBonusTotal = 0;
    this.startServe(this.rng.chance(0.5) ? 1 : -1);
  }

  setInput(up: boolean, down: boolean): void {
    this.moveUp = up;
    this.moveDown = down;
  }

  update(dtMs: number): void {
    if (this.isOver) {
      return;
    }
    this.flashMs = Math.max(0, this.flashMs - dtMs);
    if (this.ending) {
      this.endMs = Math.max(0, this.endMs - dtMs);
      this.isOver = this.endMs === 0;
      return;
    }
    let remaining = dtMs;
    while (remaining > 0 && !this.ending) {
      const step = Math.min(remaining, MAX_STEP_MS);
      remaining -= step;
      this.step(step);
    }
  }

  private step(ms: number): void {
    const direction = (this.moveDown ? 1 : 0) - (this.moveUp ? 1 : 0);
    this.playerVel = direction * PLAYER_SPEED;
    this.playerY = clampPaddleY(this.playerY + (this.playerVel * ms) / 1000, this.playerPaddleHeight);
    const profile = CPU_PROFILES[this.current.difficulty];
    const prevCpuY = this.cpuY;
    this.cpuY = stepCpu(profile, this.cpuY, cpuTargetY(profile, this.ballX, this.ballY, this.ballVx, this.aimOffset), ms, this.cpuPaddleHeight);
    this.cpuVel = (this.cpuY - prevCpuY) / (ms / 1000);
    this.updatePowerupSpawn(ms);

    if (this.serveMs > 0) {
      this.serveMs -= ms;
      if (this.serveMs <= 0) {
        this.serveMs = 0;
        this.launch();
      }
      return;
    }
    this.moveBall(ms / 1000);
  }

  private moveBall(seconds: number): void {
    const mult = this.ballSpeedMultiplier;
    this.ballX += this.ballVx * mult * seconds;
    this.ballY += this.ballVy * mult * seconds;

    if (this.ballY - HALF_BALL < FIELD_TOP) {
      this.ballY = FIELD_TOP + HALF_BALL;
      this.ballVy = Math.abs(this.ballVy);
      this.onEvent('wall');
    } else if (this.ballY + HALF_BALL > FIELD_BOTTOM) {
      this.ballY = FIELD_BOTTOM - HALF_BALL;
      this.ballVy = -Math.abs(this.ballVy);
      this.onEvent('wall');
    }

    if (this.ballVx < 0 && this.touches(PLAYER_X, this.playerY, this.playerPaddleHeight)) {
      this.bounce(this.playerY, 1, this.playerVel);
      this.aimOffset = this.rollAim();
    } else if (this.ballVx > 0 && this.touches(CPU_X, this.cpuY, this.cpuPaddleHeight)) {
      this.bounce(this.cpuY, -1, this.cpuVel);
    } else if (this.ballX + HALF_BALL < 0) {
      this.pointTo('cpu');
    } else if (this.ballX - HALF_BALL > WIDTH) {
      this.pointTo('player');
    } else {
      this.checkPowerupPickup();
    }
  }

  private touches(paddleX: number, paddleY: number, height: number = PADDLE_HEIGHT): boolean {
    return (
      this.ballX - HALF_BALL <= paddleX + PADDLE_WIDTH &&
      this.ballX + HALF_BALL >= paddleX &&
      Math.abs(this.ballY - paddleY) <= height / 2 + HALF_BALL
    );
  }

  /** Classic Pong: the further from the paddle centre the ball lands, the steeper it leaves; every hit speeds it up.
   * A paddle moving at the moment of contact also adds spin, re-normalized so the speed stays exactly `ballSpeed`. */
  private bounce(paddleY: number, away: Side, paddleVelocity: number): void {
    const offset = Math.max(-1, Math.min(1, (this.ballY - paddleY) / (HALF_PADDLE + HALF_BALL)));
    const baseAngle = offset * MAX_BOUNCE_ANGLE;
    this.ballSpeed = Math.min(this.ballSpeed + BALL_SPEED_UP, BALL_MAX_SPEED);
    const maxVy = this.ballSpeed * Math.sin(MAX_BOUNCE_ANGLE);
    const vy = Math.max(-maxVy, Math.min(maxVy, this.ballSpeed * Math.sin(baseAngle) + paddleVelocity * SPIN_FACTOR));
    this.ballVy = vy;
    this.ballVx = away * Math.sqrt(Math.max(0, this.ballSpeed * this.ballSpeed - vy * vy));
    this.ballX = away === 1 ? PLAYER_X + PADDLE_WIDTH + HALF_BALL : CPU_X - HALF_BALL;
    this.lastHitterSide = away;
    this.rallyHits++;
    this.onEvent('paddle');
  }

  private pointTo(side: 'player' | 'cpu'): void {
    if (side === 'player') {
      this.playerScore++;
      this.flashMs = this.flags.reducedMotion ? 0 : SCORE_FLASH_MS;
      if (this.rallyHits > RALLY_BONUS_MIN_HITS) {
        this.rallyBonusTotal += (this.rallyHits - RALLY_BONUS_MIN_HITS) * RALLY_BONUS_PER_HIT;
      }
    } else {
      this.cpuScore++;
    }
    if (this.playerScore >= this.winScore || this.cpuScore >= this.winScore) {
      this.won = side === 'player';
      this.ending = true;
      this.endMs = MATCH_END_MS;
      this.ballVx = 0;
      this.ballVy = 0;
      this.onEvent(this.won ? 'win' : 'lose');
      return;
    }
    this.onEvent(side === 'player' ? 'score' : 'miss');
    // The side that just conceded receives the next serve.
    this.startServe(side === 'player' ? 1 : -1);
  }

  private startServe(direction: Side): void {
    this.ballX = CENTER_X;
    this.ballY = CENTER_Y;
    this.ballVx = 0;
    this.ballVy = 0;
    this.ballSpeed = BALL_START_SPEED;
    this.serveDir = direction;
    this.serveMs = SERVE_DELAY_MS;
    this.aimOffset = this.rollAim();
    this.rallyHits = 0;
    this.lastHitterSide = undefined;
    this.growSide = undefined;
    this.growMs = 0;
    this.slowMs = 0;
    this.fireMs = 0;
    this.powerupActive = false;
    this.powerupSpawnMs = this.rollPowerupDelay();
  }

  private launch(): void {
    const angle = this.rng.range(-MAX_SERVE_ANGLE, MAX_SERVE_ANGLE);
    this.ballVx = this.serveDir * this.ballSpeed * Math.cos(angle);
    this.ballVy = this.ballSpeed * Math.sin(angle);
  }

  private updatePowerupSpawn(ms: number): void {
    this.growMs = Math.max(0, this.growMs - ms);
    this.slowMs = Math.max(0, this.slowMs - ms);
    this.fireMs = Math.max(0, this.fireMs - ms);
    if (this.growMs === 0) {
      this.growSide = undefined;
    }
    if (this.powerupActive) {
      this.powerupRemainingMs -= ms;
      if (this.powerupRemainingMs <= 0) {
        this.powerupActive = false;
        this.powerupSpawnMs = this.rollPowerupDelay();
      }
      return;
    }
    if (this.ending) {
      return;
    }
    this.powerupSpawnMs -= ms;
    if (this.powerupSpawnMs <= 0) {
      this.spawnPowerup();
    }
  }

  private spawnPowerup(): void {
    this.powerupActive = true;
    this.powerupX = this.rng.range(WIDTH * POWERUP_REGION_X_MIN, WIDTH * POWERUP_REGION_X_MAX);
    this.powerupY = this.rng.range(FIELD_TOP + POWERUP_MARGIN_Y, FIELD_BOTTOM - POWERUP_MARGIN_Y);
    this.powerupType = this.rng.pick(POWERUP_TYPES);
    this.powerupRemainingMs = POWERUP_LIFETIME_MS;
  }

  private checkPowerupPickup(): void {
    if (!this.powerupActive) {
      return;
    }
    const half = POWERUP_SIZE / 2;
    if (Math.abs(this.ballX - this.powerupX) > half + HALF_BALL || Math.abs(this.ballY - this.powerupY) > half + HALF_BALL) {
      return;
    }
    const side = this.lastHitterSide ?? (this.ballVx >= 0 ? 1 : -1);
    this.applyPowerup(this.powerupType, side);
    this.powerupActive = false;
    this.powerupSpawnMs = this.rollPowerupDelay();
    this.onEvent('powerup');
  }

  private applyPowerup(type: PowerupType, side: Side): void {
    if (type === 'grow') {
      this.growSide = side;
      this.growMs = POWERUP_DURATION_MS;
    } else if (type === 'slow') {
      this.slowMs = POWERUP_DURATION_MS;
      this.fireMs = 0;
    } else {
      this.fireMs = POWERUP_DURATION_MS;
      this.slowMs = 0;
    }
  }

  private rollPowerupDelay(): number {
    return this.rng.range(POWERUP_SPAWN_MIN_MS, POWERUP_SPAWN_MAX_MS);
  }

  private rollAim(): number {
    const error = CPU_PROFILES[this.current.difficulty].aimError;
    return this.rng.range(-error, error);
  }
}
