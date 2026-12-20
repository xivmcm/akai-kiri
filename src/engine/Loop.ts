import { FIXED_DT } from '../types';

export class GameLoop {
  private running = false;
  private rafId = 0;
  private lastTime = 0;
  private accumulator = 0;
  private fpsFrames = 0;
  private fpsTimer = 0;
  public fps = 60;

  private readonly onFixedUpdate: (dt: number) => void;
  private readonly onRender: (alpha: number) => void;

  constructor(onFixedUpdate: (dt: number) => void, onRender: (alpha: number) => void) {
    this.onFixedUpdate = onFixedUpdate;
    this.onRender = onRender;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.accumulator = 0;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.rafId = requestAnimationFrame(this.tick);
  }

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    let frameDt = (now - this.lastTime) / 1000;
    this.lastTime = now;

    // Clamp spiral of death on tab switch
    if (frameDt > 0.1) frameDt = 0.1;

    this.accumulator += frameDt;
    let steps = 0;
    while (this.accumulator >= FIXED_DT && steps < 5) {
      this.onFixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
      steps++;
    }

    this.onRender(this.accumulator / FIXED_DT);

    this.fpsFrames++;
    this.fpsTimer += frameDt;
    if (this.fpsTimer >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    this.rafId = requestAnimationFrame(this.tick);
  };
}
