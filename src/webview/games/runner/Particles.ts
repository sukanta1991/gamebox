export type ParticleKind = 'dust' | 'exhaust';

const DUST_GRAVITY = 0.0006;
const KINDS: readonly ParticleKind[] = ['dust', 'exhaust'];

/** Fixed-capacity particle pool in typed arrays: no per-frame allocations; spawning when full drops the particle. */
export class Particles {
  readonly capacity: number;
  readonly x: Float32Array;
  readonly y: Float32Array;
  private readonly vx: Float32Array;
  private readonly vy: Float32Array;
  private readonly life: Float32Array;
  private readonly maxLife: Float32Array;
  /** 0 = free, otherwise 1 + index into KINDS. */
  private readonly slot: Uint8Array;

  constructor(
    capacity: number,
    private readonly enabled: boolean,
  ) {
    this.capacity = capacity;
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.slot = new Uint8Array(capacity);
  }

  get activeCount(): number {
    let count = 0;
    for (let i = 0; i < this.capacity; i++) {
      count += this.slot[i] === 0 ? 0 : 1;
    }
    return count;
  }

  isActive(i: number): boolean {
    return this.slot[i] !== 0;
  }

  kind(i: number): ParticleKind {
    return KINDS[this.slot[i] - 1];
  }

  /** Remaining life from 1 (new) to 0. */
  fade(i: number): number {
    return this.life[i] / this.maxLife[i];
  }

  spawn(kind: ParticleKind, x: number, y: number, vx: number, vy: number, lifeMs: number): void {
    if (!this.enabled) {
      return;
    }
    const i = this.slot.indexOf(0);
    if (i < 0) {
      return;
    }
    this.slot[i] = KINDS.indexOf(kind) + 1;
    this.x[i] = x;
    this.y[i] = y;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.life[i] = lifeMs;
    this.maxLife[i] = lifeMs;
  }

  update(dtMs: number): void {
    for (let i = 0; i < this.capacity; i++) {
      if (this.slot[i] === 0) {
        continue;
      }
      this.life[i] -= dtMs;
      if (this.life[i] <= 0) {
        this.slot[i] = 0;
        continue;
      }
      if (this.slot[i] === 1) {
        this.vy[i] += DUST_GRAVITY * dtMs;
      }
      this.x[i] += this.vx[i] * dtMs;
      this.y[i] += this.vy[i] * dtMs;
    }
  }

  reset(): void {
    this.slot.fill(0);
  }
}
