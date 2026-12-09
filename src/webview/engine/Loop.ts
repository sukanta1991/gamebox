export const STEP_MS = 1000 / 60;
const MAX_FRAME_MS = 250;

export interface LoopCallbacks {
  update(dtMs: number): void;
  render(alpha: number): void;
}

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

const animationFrames: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** Fixed-timestep loop; schedules frames only while running, so a stopped loop costs no CPU. */
export class Loop {
  private handle: number | undefined;
  private lastTime = -1;
  private accumulator = 0;

  constructor(
    private readonly callbacks: LoopCallbacks,
    private readonly scheduler: FrameScheduler = animationFrames,
  ) {}

  get running(): boolean {
    return this.handle !== undefined;
  }

  start(): void {
    if (this.running) {
      return;
    }
    this.lastTime = -1;
    this.accumulator = 0;
    this.handle = this.scheduler.request(this.frame);
  }

  stop(): void {
    if (this.handle !== undefined) {
      this.scheduler.cancel(this.handle);
      this.handle = undefined;
    }
  }

  private readonly frame = (timeMs: number): void => {
    if (this.lastTime < 0) {
      this.lastTime = timeMs;
    }
    // Clamp long gaps (debugger, background tab) so the game does not fast-forward.
    this.accumulator += Math.min(timeMs - this.lastTime, MAX_FRAME_MS);
    this.lastTime = timeMs;
    while (this.accumulator >= STEP_MS && this.running) {
      this.callbacks.update(STEP_MS);
      this.accumulator -= STEP_MS;
    }
    this.callbacks.render(this.accumulator / STEP_MS);
    if (this.running) {
      this.handle = this.scheduler.request(this.frame);
    }
  };
}
