import type { Rng } from '../../engine/Rng';
import { context2d, createCanvas, type SpriteCache, type SpriteImage } from '../../engine/Sprites';
import { GROUND_Y, WORLD_HEIGHT, WORLD_WIDTH } from './config';
import type { RunnerPalette } from './palettes';
import type { SpriteKey } from './sprites';

interface Item {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

interface Strips {
  readonly skyline: SpriteImage;
  readonly ground: SpriteImage;
}

const SKYLINE_SPAN = 720;
const SKYLINE_MAX_HEIGHT = 58;
const SKYLINE_TOP = GROUND_Y - SKYLINE_MAX_HEIGHT;
const GROUND_SPAN = 600;
const GROUND_TOP = GROUND_Y + 1;
const CLOUD_SPAN = 900;
const SKYLINE_FACTOR = 0.15;
const CLOUD_FACTOR = 0.3;

/** Parallax background: far skyline, clouds, sun/moon and stars, and textured ground. Laid out once per game. */
export class Scenery {
  private skylineOffset = 0;
  private cloudOffset = 0;
  private groundOffset = 0;
  private readonly buildings: Item[] = [];
  private readonly windows: Item[] = [];
  private readonly clouds: Item[] = [];
  private readonly stars: Item[] = [];
  private readonly pebbles: Item[] = [];
  /** Skyline and ground are baked into wrapping strips per palette, so a frame draws 2 images instead of ~150 rects. */
  private readonly strips = new WeakMap<RunnerPalette, Strips>();

  constructor(rng: Rng) {
    for (let x = 0; x < SKYLINE_SPAN; ) {
      const w = rng.int(18, 40);
      const h = rng.int(18, SKYLINE_MAX_HEIGHT);
      this.buildings.push({ x, y: GROUND_Y - h, w, h });
      for (let wy = GROUND_Y - h + 4; wy < GROUND_Y - 4; wy += 6) {
        for (let wx = x + 3; wx < x + w - 3; wx += 5) {
          if (rng.chance(0.2)) {
            this.windows.push({ x: wx, y: wy, w: 2, h: 2 });
          }
        }
      }
      x += w + rng.int(2, 10);
    }
    for (let x = 40; x < CLOUD_SPAN; x += rng.int(160, 260)) {
      this.clouds.push({ x, y: rng.int(12, 56), w: 16, h: 5 });
    }
    for (let i = 0; i < 28; i++) {
      this.stars.push({ x: rng.int(0, WORLD_WIDTH - 1), y: rng.int(4, GROUND_Y - 70), w: 1, h: 1 });
    }
    for (let x = 0; x < GROUND_SPAN; x += rng.int(6, 22)) {
      this.pebbles.push({ x, y: GROUND_Y + rng.int(3, WORLD_HEIGHT - GROUND_Y - 4), w: rng.int(1, 3), h: 1 });
    }
  }

  reset(): void {
    this.skylineOffset = 0;
    this.cloudOffset = 0;
    this.groundOffset = 0;
  }

  update(dx: number): void {
    this.skylineOffset = (this.skylineOffset + dx * SKYLINE_FACTOR) % SKYLINE_SPAN;
    this.cloudOffset = (this.cloudOffset + dx * CLOUD_FACTOR) % CLOUD_SPAN;
    this.groundOffset = (this.groundOffset + dx) % GROUND_SPAN;
  }

  /** `lag` is the world distance not yet shown this frame (render interpolation). */
  render(ctx: CanvasRenderingContext2D, palette: RunnerPalette, night: number, lag: number, sprites: SpriteCache<SpriteKey>): void {
    ctx.fillStyle = palette.sky;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.fillStyle = palette.star;
    for (const star of this.stars) {
      ctx.fillRect(star.x, star.y, 1, 1);
    }
    if (night < 1) {
      ctx.globalAlpha = 1 - night;
      ctx.drawImage(sprites.get('sun', palette), 520, 18);
    }
    if (night > 0) {
      ctx.globalAlpha = night;
      ctx.drawImage(sprites.get('moon', palette), 520, 18);
    }
    ctx.globalAlpha = 1;

    const cloud = sprites.get('cloud', palette);
    for (const item of this.clouds) {
      const x = wrap(item.x - this.cloudOffset + lag * CLOUD_FACTOR, CLOUD_SPAN);
      if (x < WORLD_WIDTH) {
        ctx.drawImage(cloud, x, item.y);
      }
      if (x + item.w > CLOUD_SPAN) {
        ctx.drawImage(cloud, x - CLOUD_SPAN, item.y);
      }
    }

    const strips = this.stripsFor(palette);
    drawStrip(ctx, strips.skyline, this.skylineOffset - lag * SKYLINE_FACTOR, SKYLINE_SPAN, SKYLINE_TOP);
    ctx.fillStyle = palette.ground;
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 1);
    drawStrip(ctx, strips.ground, this.groundOffset - lag, GROUND_SPAN, GROUND_TOP);
  }

  private stripsFor(palette: RunnerPalette): Strips {
    let strips = this.strips.get(palette);
    if (!strips) {
      const skyline = createCanvas(SKYLINE_SPAN, SKYLINE_MAX_HEIGHT);
      const skylineCtx = context2d(skyline);
      bake(skylineCtx, this.buildings, palette.skyline, SKYLINE_SPAN, SKYLINE_TOP);
      bake(skylineCtx, this.windows, palette.lights, SKYLINE_SPAN, SKYLINE_TOP);
      const ground = createCanvas(GROUND_SPAN, WORLD_HEIGHT - GROUND_TOP);
      bake(context2d(ground), this.pebbles, palette.groundDetail, GROUND_SPAN, GROUND_TOP);
      strips = { skyline, ground };
      this.strips.set(palette, strips);
    }
    return strips;
  }
}

function wrap(x: number, span: number): number {
  return Math.round(((x % span) + span) % span);
}

/** Draws a strip that repeats every `span` pixels, scrolled left by `offset`. */
function drawStrip(ctx: CanvasRenderingContext2D, strip: SpriteImage, offset: number, span: number, y: number): void {
  const x = -wrap(offset, span);
  ctx.drawImage(strip, x, y);
  if (x + span < WORLD_WIDTH) {
    ctx.drawImage(strip, x + span, y);
  }
}

function bake(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, items: readonly Item[], color: string, span: number, top: number): void {
  ctx.fillStyle = color;
  for (const item of items) {
    ctx.fillRect(item.x, item.y - top, item.w, item.h);
    if (item.x + item.w > span) {
      ctx.fillRect(item.x - span, item.y - top, item.w, item.h);
    }
  }
}
