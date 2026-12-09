import { setBox, type Box } from './Box';
import { GROUND_Y, PHYSICS, RUNNER, RUNNER_X } from './config';
import type { FixedSpriteKey } from './sprites';

export type RunnerState = 'run' | 'jump' | 'duck' | 'dead';

export class Runner {
  state: RunnerState = 'run';
  /** Feet height above the ground. */
  height = 0;
  previousHeight = 0;
  /** Upward velocity in px/ms. */
  velocity = 0;
  private jumpHeld = false;
  private duckHeld = false;
  private cutPending = false;
  private animationMs = 0;

  reset(): void {
    this.state = 'run';
    this.height = 0;
    this.previousHeight = 0;
    this.velocity = 0;
    this.jumpHeld = false;
    this.duckHeld = false;
    this.cutPending = false;
    this.animationMs = 0;
  }

  get grounded(): boolean {
    return this.height === 0 && this.velocity === 0;
  }

  /** Returns true if a jump started. */
  setJump(pressed: boolean): boolean {
    const wasHeld = this.jumpHeld;
    this.jumpHeld = pressed;
    if (this.state === 'dead') {
      return false;
    }
    if (!pressed) {
      this.cutPending = true;
      return false;
    }
    if (wasHeld || !this.grounded) {
      return false;
    }
    this.state = 'jump';
    this.velocity = PHYSICS.jumpVelocity;
    this.cutPending = false;
    return true;
  }

  /** Returns true if the runner started ducking on the ground. */
  setDuck(pressed: boolean): boolean {
    this.duckHeld = pressed;
    if (this.state === 'dead' || !this.grounded) {
      return false;
    }
    const wasDucking = this.state === 'duck';
    this.state = pressed ? 'duck' : 'run';
    return pressed && !wasDucking;
  }

  die(): void {
    this.state = 'dead';
  }

  /** Returns true on the step the runner lands. */
  update(dtMs: number): boolean {
    this.previousHeight = this.height;
    this.animationMs += dtMs;
    if (this.state === 'dead' || this.grounded) {
      return false;
    }
    if (this.cutPending && this.height >= PHYSICS.minJumpHeight && this.velocity > PHYSICS.releaseVelocity) {
      this.velocity = PHYSICS.releaseVelocity;
      this.cutPending = false;
    }
    const gravity = PHYSICS.gravity * (this.duckHeld ? PHYSICS.fastFallGravityScale : 1);
    this.velocity -= gravity * dtMs;
    this.height += this.velocity * dtMs;
    if (this.height > 0) {
      return false;
    }
    this.height = 0;
    this.velocity = 0;
    this.state = this.duckHeld ? 'duck' : 'run';
    return true;
  }

  sprite(): FixedSpriteKey {
    const alternate = Math.floor(this.animationMs / RUNNER.frameMs) % 2 === 1;
    switch (this.state) {
      case 'jump':
        return 'jump';
      case 'dead':
        return 'dead';
      case 'duck':
        return alternate ? 'duck2' : 'duck1';
      default:
        return alternate ? 'run2' : 'run1';
    }
  }

  /** Writes shrunk hitboxes (head + body) into `out` and returns how many were written. */
  hitboxes(out: [Box, Box], height = this.height): number {
    const feet = GROUND_Y - height;
    if (this.state === 'duck') {
      const top = feet - RUNNER.duckHeight;
      setBox(out[0], RUNNER_X + 12, top + 1, 5, 4);
      setBox(out[1], RUNNER_X + 2, top + 4, 11, RUNNER.duckHeight - 5);
      return 2;
    }
    const top = feet - RUNNER.standHeight;
    // The tucked jump sprite leaves its bottom three rows empty.
    const legs = this.state === 'jump' ? 3 : 0;
    setBox(out[0], RUNNER_X + 4, top + 1, 5, 5);
    setBox(out[1], RUNNER_X + 3, top + 6, 7, RUNNER.standHeight - 7 - legs);
    return 2;
  }
}
