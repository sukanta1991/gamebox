import { FIELD_BOTTOM, FIELD_HEIGHT, FIELD_TOP, PADDLE_HEIGHT, WIDTH, type CpuProfile } from './config';

const HALF_PADDLE = PADDLE_HEIGHT / 2;
export const MIN_PADDLE_Y = FIELD_TOP + HALF_PADDLE;
export const MAX_PADDLE_Y = FIELD_BOTTOM - HALF_PADDLE;
const IDLE_Y = FIELD_TOP + FIELD_HEIGHT / 2;

/** `height` lets a grown paddle (see power-ups) stay inside the court without changing its centre. */
export function clampPaddleY(y: number, height: number = PADDLE_HEIGHT): number {
  const half = height / 2;
  return Math.min(FIELD_BOTTOM - half, Math.max(FIELD_TOP + half, y));
}

/**
 * Where the CPU wants its paddle centre. It ignores a ball that is moving away or has not yet reached its
 * reaction line, and otherwise aims at the ball's height plus a per-return error, so it can be out-played.
 */
export function cpuTargetY(profile: CpuProfile, ballX: number, ballY: number, ballVx: number, aimOffset: number): number {
  if (ballVx <= 0 || ballX < WIDTH * profile.reactAt) {
    return IDLE_Y;
  }
  return ballY + aimOffset;
}

/** Moves the paddle toward `target` at no more than the profile's speed, stopping inside the dead zone. */
export function stepCpu(profile: CpuProfile, paddleY: number, target: number, dtMs: number, height: number = PADDLE_HEIGHT): number {
  const distance = target - paddleY;
  if (Math.abs(distance) <= profile.deadZone) {
    return paddleY;
  }
  const move = Math.min(Math.abs(distance), (profile.speed * dtMs) / 1000);
  return clampPaddleY(paddleY + Math.sign(distance) * move, height);
}
