import { INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../types';

export class PixelCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;
  private readonly displayCanvas: HTMLCanvasElement;
  private readonly displayCtx: CanvasRenderingContext2D;

  constructor(displayCanvas: HTMLCanvasElement) {
    this.displayCanvas = displayCanvas;
    const dCtx = displayCanvas.getContext('2d', { alpha: false });
    if (!dCtx) throw new Error('Could not acquire 2D context on display canvas');
    this.displayCtx = dCtx;
    this.displayCtx.imageSmoothingEnabled = false;

    this.canvas = document.createElement('canvas');
    this.canvas.width = INTERNAL_WIDTH;
    this.canvas.height = INTERNAL_HEIGHT;
    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not acquire 2D context on offscreen buffer');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;

    this.handleResize();
    window.addEventListener('resize', () => this.handleResize());
  }

  public handleResize(): void {
    // Keep internal canvas crisp 480x270; CSS scales it with image-rendering: pixelated
    this.displayCanvas.width = INTERNAL_WIDTH;
    this.displayCanvas.height = INTERNAL_HEIGHT;
    this.displayCtx.imageSmoothingEnabled = false;
  }

  public clear(color: string = '#0a090e'): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
  }

  public pset(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= INTERNAL_WIDTH || iy < 0 || iy >= INTERNAL_HEIGHT) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(ix, iy, 1, 1);
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  public ditherRect(
    x: number,
    y: number,
    w: number,
    h: number,
    colorA: string,
    colorB: string,
    density: number = 0.5
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iw = Math.round(w);
    const ih = Math.round(h);
    this.ctx.fillStyle = colorA;
    this.ctx.fillRect(ix, iy, iw, ih);
    this.ctx.fillStyle = colorB;
    const step = density >= 0.5 ? 2 : 3;
    for (let py = 0; py < ih; py++) {
      const offset = (py % 2) * (step === 2 ? 1 : 1);
      for (let px = offset; px < iw; px += step) {
        if (density > 0.7 || (px + py) % 2 === 0) {
          this.ctx.fillRect(ix + px, iy + py, 1, 1);
        }
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thickness: number = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;

    this.ctx.fillStyle = color;
    const half = Math.floor(thickness / 2);

    while (true) {
      this.ctx.fillRect(ix0 - half, iy0 - half, thickness, thickness);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  public circle(cx: number, cy: number, r: number, color: string): void {
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const ir = Math.max(1, Math.round(r));
    this.ctx.fillStyle = color;
    for (let y = -ir; y <= ir; y++) {
      const span = Math.floor(Math.sqrt(ir * ir - y * y));
      this.ctx.fillRect(icx - span, icy + y, span * 2 + 1, 1);
    }
  }

  public present(
    camX: number,
    camY: number,
    zoom: number,
    kurosawaFlash: number,
    crimsonFlash: number,
    renderScreenSpaceOverlay?: (ctx: CanvasRenderingContext2D) => void
  ): void {
    const d = this.displayCtx;
    d.save();
    d.imageSmoothingEnabled = false;
    d.fillStyle = '#0a090e';
    d.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);

    // Apply camera zoom & offset
    if (Math.abs(zoom - 1) > 0.002 || Math.abs(camX) > 0.2 || Math.abs(camY) > 0.2) {
      const cx = INTERNAL_WIDTH / 2;
      const cy = INTERNAL_HEIGHT / 2;
      d.translate(Math.round(cx), Math.round(cy));
      d.scale(zoom, zoom);
      d.translate(Math.round(-cx - camX), Math.round(-cy - camY));
    }

    d.drawImage(this.canvas, 0, 0);
    d.restore();

    // Kurosawa decisive cut inversion / flash effect
    if (kurosawaFlash > 0.01) {
      d.save();
      if (kurosawaFlash > 0.55) {
        d.globalCompositeOperation = 'difference';
        d.fillStyle = '#f5eee0';
        d.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
      } else {
        d.fillStyle = `rgba(240, 232, 215, ${(kurosawaFlash * 0.7).toFixed(3)})`;
        d.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
      }
      d.restore();
    }

    if (crimsonFlash > 0.01) {
      d.save();
      d.fillStyle = `rgba(184, 17, 34, ${(crimsonFlash * 0.35).toFixed(3)})`;
      d.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
      d.restore();
    }

    // Screen-space HUD (never cropped by camera zoom!)
    if (renderScreenSpaceOverlay) {
      d.save();
      d.imageSmoothingEnabled = false;
      renderScreenSpaceOverlay(d);
      d.restore();
    }
  }
}
