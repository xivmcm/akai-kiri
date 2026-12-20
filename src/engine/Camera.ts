import { INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../types';

export class Camera {
  public x = 0;
  public y = 0;
  public targetX = 0;
  public targetY = 0;
  public zoom = 1;
  public targetZoom = 1;

  public shakeTrauma = 0;
  public shakeEnabled = true;
  public hitStopTimer = 0;
  public kurosawaFlash = 0;
  public crimsonFlash = 0;
  public slowMoTimer = 0;
  public slowMoScale = 1;

  private shakeOffsetX = 0;
  private shakeOffsetY = 0;

  public reset(): void {
    this.x = 0;
    this.y = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.zoom = 1;
    this.targetZoom = 1;
    this.shakeTrauma = 0;
    this.hitStopTimer = 0;
    this.kurosawaFlash = 0;
    this.crimsonFlash = 0;
    this.slowMoTimer = 0;
    this.slowMoScale = 1;
  }

  public addShake(amount: number): void {
    if (!this.shakeEnabled) return;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  public triggerHitStop(seconds: number): void {
    this.hitStopTimer = Math.max(this.hitStopTimer, seconds);
  }

  public triggerKurosawa(duration: number = 0.22): void {
    this.kurosawaFlash = Math.max(this.kurosawaFlash, duration);
  }

  public triggerCrimsonFlash(intensity: number = 0.85): void {
    this.crimsonFlash = Math.max(this.crimsonFlash, intensity);
  }

  public triggerSlowMo(duration: number, scale: number = 0.35): void {
    this.slowMoTimer = Math.max(this.slowMoTimer, duration);
    this.slowMoScale = scale;
  }

  public focusOn(worldX: number, worldY: number, desiredZoom: number): void {
    this.targetZoom = Math.max(1, Math.min(1.45, desiredZoom));
    const maxPanX = (INTERNAL_WIDTH * (this.targetZoom - 1)) / (2 * this.targetZoom);
    const maxPanY = (INTERNAL_HEIGHT * (this.targetZoom - 1)) / (2 * this.targetZoom);
    const rawX = worldX - INTERNAL_WIDTH / 2;
    const rawY = worldY - INTERNAL_HEIGHT / 2;
    this.targetX = Math.max(-maxPanX, Math.min(maxPanX, rawX));
    this.targetY = Math.max(-maxPanY, Math.min(maxPanY, rawY));
  }

  public update(dt: number): boolean {
    // Decay flashes even during hitstop
    if (this.kurosawaFlash > 0) {
      this.kurosawaFlash = Math.max(0, this.kurosawaFlash - dt * 1.45);
    }
    if (this.crimsonFlash > 0) {
      this.crimsonFlash = Math.max(0, this.crimsonFlash - dt * 2.2);
    }

    // Update shake
    if (this.shakeTrauma > 0) {
      const shake = this.shakeTrauma * this.shakeTrauma;
      this.shakeOffsetX = (Math.random() * 2 - 1) * 7 * shake;
      this.shakeOffsetY = (Math.random() * 2 - 1) * 5 * shake;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    // Smooth camera interpolation
    const lerp = 1 - Math.exp(-dt * 8);
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;

    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
      if (this.slowMoTimer <= 0) this.slowMoScale = 1;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return true; // Simulation frozen for hit-stop
    }

    return false;
  }

  public get renderX(): number {
    return this.x + this.shakeOffsetX;
  }

  public get renderY(): number {
    return this.y + this.shakeOffsetY;
  }
}
