import { setBox, type Box } from './Box';
import { GROUND_Y, ROCKET, type RocketLane } from './config';
import { wallKey, type SpriteKey } from './sprites';

export type ObstacleKind = 'wall' | 'rocket';

/** Pooled wall cluster or rocket; `x` is the left edge in world pixels. */
export class Obstacle {
  active = false;
  kind: ObstacleKind = 'wall';
  lane: RocketLane = 'low';
  x = 0;
  width = 0;
  height = 0;
  /** Bottom edge above the ground. */
  bottom = 0;
  exhaustMs = 0;
  private wallSprite: SpriteKey = 'rocket1';

  setWall(x: number, width: number, height: number, count: number, gap: number): this {
    this.active = true;
    this.kind = 'wall';
    this.x = x;
    this.width = width * count + gap * (count - 1);
    this.height = height;
    this.bottom = 0;
    this.wallSprite = wallKey(width, height, count);
    return this;
  }

  setRocket(x: number, lane: RocketLane): this {
    this.active = true;
    this.kind = 'rocket';
    this.lane = lane;
    this.x = x;
    this.width = ROCKET.width;
    this.height = ROCKET.height;
    this.bottom = ROCKET.lanes[lane];
    this.exhaustMs = 0;
    return this;
  }

  get top(): number {
    return GROUND_Y - this.bottom - this.height;
  }

  sprite(timeMs: number): SpriteKey {
    if (this.kind === 'wall') {
      return this.wallSprite;
    }
    return Math.floor(timeMs / 90) % 2 === 0 ? 'rocket1' : 'rocket2';
  }

  hitbox(out: Box): Box {
    if (this.kind === 'rocket') {
      // Body only: the flame on the right is harmless.
      return setBox(out, this.x + 1, this.top + 1, ROCKET.width - 5, ROCKET.height - 2);
    }
    return setBox(out, this.x + 1, this.top + 1, this.width - 2, this.height - 1);
  }
}
