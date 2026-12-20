export interface ClothNode {
  x: number;
  y: number;
  oldX: number;
  oldY: number;
}

export class VerletCloth {
  public nodes: ClothNode[] = [];
  private readonly segLen: number;
  private readonly gravity: number;

  constructor(segments: number, segLen: number, startX: number, startY: number, gravity: number = 95) {
    this.segLen = segLen;
    this.gravity = gravity;
    for (let i = 0; i < segments; i++) {
      this.nodes.push({
        x: startX - i * segLen,
        y: startY + i * 0.5,
        oldX: startX - i * segLen,
        oldY: startY + i * 0.5,
      });
    }
  }

  public reset(anchorX: number, anchorY: number, dirX: number): void {
    for (let i = 0; i < this.nodes.length; i++) {
      const nx = anchorX - dirX * i * this.segLen;
      const ny = anchorY + i * 0.6;
      this.nodes[i].x = nx;
      this.nodes[i].y = ny;
      this.nodes[i].oldX = nx;
      this.nodes[i].oldY = ny;
    }
  }

  public update(anchorX: number, anchorY: number, windX: number, dt: number, time: number): void {
    if (this.nodes.length === 0) return;

    // Pin root node
    this.nodes[0].x = anchorX;
    this.nodes[0].y = anchorY;

    const drag = 0.9;
    for (let i = 1; i < this.nodes.length; i++) {
      const n = this.nodes[i];
      const vx = (n.x - n.oldX) * drag;
      const vy = (n.y - n.oldY) * drag;
      n.oldX = n.x;
      n.oldY = n.y;

      const flutter = Math.sin(time * 9 + i * 1.3) * 28;
      n.x += vx + (windX + flutter * 0.35) * dt * dt * 18;
      n.y += vy + (this.gravity + flutter * 0.45) * dt * dt;
    }

    // Distance constraints (3 iterations for crisp tautness)
    for (let iter = 0; iter < 3; iter++) {
      this.nodes[0].x = anchorX;
      this.nodes[0].y = anchorY;
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1];
        const b = this.nodes[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - this.segLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.3;
          a.y += dy * diff * 0.3;
          b.x -= dx * diff * 0.7;
          b.y -= dy * diff * 0.7;
        }
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D, primaryColor: string, shadowColor: string, thickness: number = 2): void {
    for (let i = 0; i < this.nodes.length - 1; i++) {
      const a = this.nodes[i];
      const b = this.nodes[i + 1];
      const steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)));
      const w = i >= this.nodes.length - 2 ? Math.max(1, thickness - 1) : thickness;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = Math.round(a.x + (b.x - a.x) * t);
        const py = Math.round(a.y + (b.y - a.y) * t);
        ctx.fillStyle = shadowColor;
        ctx.fillRect(px, py + 1, w, w);
        ctx.fillStyle = primaryColor;
        ctx.fillRect(px, py, w, w);
      }
    }
  }
}
