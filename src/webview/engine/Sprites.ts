/** Sprite pixel char → CSS colour. `.` and space are always transparent. */
export type Palette = Readonly<Record<string, string>>;

export interface SpritePixels {
  readonly width: number;
  readonly height: number;
  /** Horizontal runs of one colour, so drawing needs one `fillRect` per run instead of per pixel. */
  readonly runs: readonly { x: number; y: number; length: number; color: string }[];
}

export type SpriteImage = HTMLCanvasElement | OffscreenCanvas;

export function parseSprite(rows: readonly string[], palette: Palette): SpritePixels {
  const width = rows[0]?.length ?? 0;
  const runs: { x: number; y: number; length: number; color: string }[] = [];
  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`Sprite row ${y} has length ${row.length}, expected ${width}`);
    }
    let x = 0;
    while (x < width) {
      const char = row[x];
      let end = x + 1;
      while (end < width && row[end] === char) {
        end++;
      }
      if (char !== '.' && char !== ' ') {
        const color = palette[char];
        if (color === undefined) {
          throw new Error(`Sprite uses '${char}' which is not in the palette`);
        }
        runs.push({ x, y, length: end - x, color });
      }
      x = end;
    }
  });
  return { width, height: rows.length, runs };
}

export function createCanvas(width: number, height: number): SpriteImage {
  const canvas = typeof OffscreenCanvas === 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(width, height);
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function context2d(canvas: SpriteImage): CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D {
  return canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
}

export function createSprite(rows: readonly string[], palette: Palette): SpriteImage {
  const { width, height, runs } = parseSprite(rows, palette);
  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  for (const run of runs) {
    ctx.fillStyle = run.color;
    ctx.fillRect(run.x, run.y, run.length, 1);
  }
  return canvas;
}

/** Pre-renders each sprite once per palette; palette objects are the cache key, so reuse them. */
export class SpriteCache<K extends string> {
  private readonly cache = new WeakMap<Palette, Map<K, SpriteImage>>();

  constructor(private readonly rowsFor: (key: K) => readonly string[]) {}

  get(key: K, palette: Palette): SpriteImage {
    let byKey = this.cache.get(palette);
    if (!byKey) {
      byKey = new Map();
      this.cache.set(palette, byKey);
    }
    let image = byKey.get(key);
    if (!image) {
      image = createSprite(this.rowsFor(key), palette);
      byKey.set(key, image);
    }
    return image;
  }
}

/** Linear blend of two `#rrggbb` colours. */
export function lerpColor(from: string, to: string, t: number): string {
  const a = parseHex(from);
  const b = parseHex(to);
  const clamped = Math.min(Math.max(t, 0), 1);
  const mix = (i: number) => Math.round(a[i] + (b[i] - a[i]) * clamped).toString(16).padStart(2, '0');
  return `#${mix(0)}${mix(1)}${mix(2)}`;
}

function parseHex(color: string): [number, number, number] {
  const match = /^#([0-9a-f]{6})$/i.exec(color);
  if (!match) {
    throw new Error(`Expected #rrggbb colour, got '${color}'`);
  }
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}
