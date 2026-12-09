export interface CanvasFit {
  readonly cssWidth: number;
  readonly cssHeight: number;
  /** Device pixels per logical game pixel. */
  readonly pixelRatio: number;
}

const MIN_SCALE = 0.25;

/** Integer CSS scale when the world fits at least 1×, so pixel art stays crisp; fractional only below 1×. */
export function computeFit(width: number, height: number, availWidth: number, availHeight: number, dpr: number): CanvasFit {
  const fit = Math.min(availWidth / width, availHeight / height);
  const scale = fit >= 1 ? Math.floor(fit) : Math.max(fit, MIN_SCALE);
  return { cssWidth: width * scale, cssHeight: height * scale, pixelRatio: scale * dpr };
}

/** Owns the game canvas: fixed logical resolution, scaled to its container, smoothing off. */
export class GameCanvas {
  readonly ctx: CanvasRenderingContext2D;
  private readonly observer: ResizeObserver;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly width: number,
    readonly height: number,
    private readonly container: HTMLElement,
    private readonly onResize: () => void,
  ) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D is not available');
    }
    this.ctx = ctx;
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(container);
    this.fit();
  }

  dispose(): void {
    this.observer.disconnect();
  }

  private fit(): void {
    const { cssWidth, cssHeight, pixelRatio } = computeFit(
      this.width,
      this.height,
      this.container.clientWidth,
      this.container.clientHeight,
      window.devicePixelRatio || 1,
    );
    this.canvas.style.width = `${cssWidth}px`;
    this.canvas.style.height = `${cssHeight}px`;
    this.canvas.width = Math.round(this.width * pixelRatio);
    this.canvas.height = Math.round(this.height * pixelRatio);
    // Resizing resets context state.
    this.ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.onResize();
  }
}
