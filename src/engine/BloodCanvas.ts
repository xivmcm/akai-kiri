import { FLOOR_Y, GoreLevel, INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../types';
import { PALETTE } from '../render/Palette';

interface BloodDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  bgStickY: number; // Optional Y where droplet can stick to background wall/pillar
}

export class BloodCanvas {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private droplets: BloodDroplet[] = [];
  public goreLevel: GoreLevel = 'high';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = INTERNAL_WIDTH;
    this.canvas.height = INTERNAL_HEIGHT;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create BloodCanvas 2D context');
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
  }

  public clear(): void {
    this.ctx.clearRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    this.droplets = [];
  }

  public spawnSpray(
    x: number,
    y: number,
    dirX: number,
    intensity: number,
    isFatal: boolean
  ): void {
    if (this.goreLevel === 'off') return;
    const mult = this.goreLevel === 'low' ? 0.35 : 1;
    const count = Math.round((isFatal ? 44 : 18) * intensity * mult);
    const colors = [PALETTE.bloodBright, PALETTE.crimsonGlow, PALETTE.bloodDeep, PALETTE.bloodDark];

    for (let i = 0; i < count; i++) {
      const spread = isFatal ? 1.45 : 0.95;
      const baseAngle = dirX >= 0 ? -0.35 : Math.PI + 0.35;
      const angle = baseAngle + (Math.random() - 0.5) * spread;
      const speed = (isFatal ? 75 : 55) + Math.random() * (isFatal ? 175 : 105);
      const size = Math.random() < 0.25 ? 2 : 1;

      this.droplets.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - Math.random() * 45,
        size,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 0.7 + Math.random() * 0.9,
        bgStickY: Math.random() < 0.22 ? FLOOR_Y - 12 - Math.random() * 70 : -1,
      });
    }

    // Immediate arterial slash mist stain on background/floor if fatal
    if (isFatal && this.goreLevel === 'high') {
      for (let i = 0; i < 9; i++) {
        const sx = x + dirX * (6 + Math.random() * 28);
        const sy = y + (Math.random() - 0.5) * 26;
        if (sy < FLOOR_Y - 4 && Math.random() < 0.45) {
          this.stampDecal(sx, sy, 1 + Math.floor(Math.random() * 2), PALETTE.bloodDeep, 0.45);
        }
      }
    }
  }

  public addPool(x: number, radius: number): void {
    if (this.goreLevel === 'off') return;
    const mult = this.goreLevel === 'low' ? 0.5 : 1;
    const r = Math.max(3, Math.round(radius * mult));
    const ix = Math.round(x);
    const iy = FLOOR_Y + 1;

    this.ctx.fillStyle = PALETTE.bloodDark;
    this.ctx.fillRect(ix - r, iy, r * 2, 2);
    this.ctx.fillStyle = PALETTE.bloodDeep;
    this.ctx.fillRect(ix - Math.round(r * 0.75), iy - 1, Math.round(r * 1.5), 2);
    this.ctx.fillStyle = PALETTE.bloodBright;
    this.ctx.fillRect(ix - Math.round(r * 0.35), iy, Math.round(r * 0.7), 1);
  }

  private stampDecal(x: number, y: number, w: number, color: string, alpha: number = 1): void {
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), 1);
    this.ctx.restore();
  }

  public update(dt: number): void {
    const gravity = 380;
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.vy += gravity * dt;
      d.vx *= 1 - dt * 0.65;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt;

      // Stick to background elements (walls/torii/bamboo pillars)
      if (d.bgStickY > 0 && d.vy > 10 && Math.abs(d.y - d.bgStickY) < 4) {
        this.stampDecal(d.x, d.y, d.size, d.color, 0.5);
        if (Math.random() < 0.4) {
          this.stampDecal(d.x, d.y + 1, 1, PALETTE.bloodDark, 0.35);
        }
        this.droplets.splice(i, 1);
        continue;
      }

      // Hit arena ground -> permanent splatter
      if (d.y >= FLOOR_Y) {
        const splatterY = FLOOR_Y + Math.floor(Math.random() * 5);
        const splatterW = d.size + (Math.abs(d.vx) > 70 ? Math.floor(Math.random() * 4) + 1 : 0);
        this.ctx.fillStyle = Math.random() < 0.4 ? PALETTE.bloodDark : d.color;
        this.ctx.fillRect(Math.round(d.x), splatterY, splatterW, Math.random() < 0.3 ? 2 : 1);
        this.droplets.splice(i, 1);
        continue;
      }

      // Hit screen edges (walls)
      if (d.x <= 2 || d.x >= INTERNAL_WIDTH - 3) {
        this.stampDecal(d.x, d.y, 2, d.color, 0.7);
        this.droplets.splice(i, 1);
        continue;
      }

      if (d.life <= 0) {
        this.droplets.splice(i, 1);
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Draw persistent stains on ground & background
    ctx.drawImage(this.canvas, 0, 0);

    // Draw airborne droplets
    for (const d of this.droplets) {
      ctx.fillStyle = d.color;
      ctx.fillRect(Math.round(d.x), Math.round(d.y), d.size, d.size);
    }
  }
}
