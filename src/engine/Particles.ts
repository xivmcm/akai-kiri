import { FLOOR_Y, GoreLevel, HeadgearType } from '../types';
import { PALETTE } from '../render/Palette';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke' | 'shard' | 'leaf' | 'dust' | 'cut_line';
  angle?: number;
  vAngle?: number;
  length?: number;
}

export interface SeveredPart {
  kind: 'helmet' | 'head' | 'arm';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  grounded: boolean;
  primaryColor: string;
  secondaryColor: string;
  headgear?: HeadgearType;
  bloodTimer: number;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  color: string;
  life: number;
  maxLife: number;
  crouch: number;
}

export class ParticleSystem {
  public particles: Particle[] = [];
  public severedParts: SeveredPart[] = [];
  public afterimages: Afterimage[] = [];
  public goreLevel: GoreLevel = 'high';

  public clear(): void {
    this.particles = [];
    this.severedParts = [];
    this.afterimages = [];
  }

  public spawnDeflectSparks(x: number, y: number, perfect: boolean): void {
    const count = perfect ? 28 : 12;
    const colors = perfect
      ? [PALETTE.sparkWhite, PALETTE.goldBright, PALETTE.goldMid, PALETTE.emberOrange]
      : [PALETTE.sparkWhite, PALETTE.steelBright, PALETTE.goldBright];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (perfect ? 60 : 35) + Math.random() * (perfect ? 160 : 90);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 25,
        gravity: 240,
        drag: 1.5,
        size: perfect && Math.random() < 0.35 ? 2 : 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life: (perfect ? 0.32 : 0.2) + Math.random() * 0.25,
        maxLife: 0.5,
        kind: 'spark',
      });
    }

    if (perfect) {
      // Cross glint lines
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0,
        size: 1,
        color: PALETTE.sparkWhite,
        alpha: 1,
        life: 0.14,
        maxLife: 0.14,
        kind: 'cut_line',
        angle: -0.6,
        length: 26,
      });
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0,
        size: 1,
        color: PALETTE.goldBright,
        alpha: 1,
        life: 0.16,
        maxLife: 0.16,
        kind: 'cut_line',
        angle: 0.95,
        length: 22,
      });
    }
  }

  public spawnArmorShatter(x: number, y: number, dirX: number, armorColor: string, highlight: string): void {
    for (let i = 0; i < 16; i++) {
      const a = (dirX >= 0 ? -0.4 : Math.PI + 0.4) + (Math.random() - 0.5) * 1.4;
      const spd = 65 + Math.random() * 130;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        gravity: 360,
        drag: 0.5,
        size: Math.random() < 0.5 ? 3 : 2,
        color: Math.random() < 0.4 ? highlight : armorColor,
        alpha: 1,
        life: 0.65 + Math.random() * 0.5,
        maxLife: 1.1,
        kind: 'shard',
      });
    }
    this.spawnDeflectSparks(x, y, true);
  }

  public spawnIaiSlashLine(x: number, y: number, angle: number, length: number, color: string): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      gravity: 0,
      drag: 0,
      size: 2,
      color,
      alpha: 1,
      life: 0.34,
      maxLife: 0.34,
      kind: 'cut_line',
      angle,
      length,
    });
  }

  public spawnSmokeBurst(x: number, y: number, count: number = 14, color: string = '#5a637a'): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 12 + Math.random() * 48;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        gravity: -15,
        drag: 2.4,
        size: 4 + Math.floor(Math.random() * 5),
        color,
        alpha: 0.75,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        kind: 'smoke',
      });
    }
  }

  public spawnFootDust(x: number, dirX: number, count: number = 5): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: FLOOR_Y - 1,
        vx: -dirX * (15 + Math.random() * 35) + (Math.random() - 0.5) * 12,
        vy: -(8 + Math.random() * 20),
        gravity: 30,
        drag: 3.0,
        size: Math.random() < 0.5 ? 2 : 1,
        color: '#8b95a8',
        alpha: 0.65,
        life: 0.22 + Math.random() * 0.2,
        maxLife: 0.42,
        kind: 'dust',
      });
    }
  }

  public spawnSeveredPart(
    kind: 'helmet' | 'head' | 'arm',
    x: number,
    y: number,
    dirX: number,
    primaryColor: string,
    secondaryColor: string,
    headgear?: HeadgearType
  ): void {
    if (kind !== 'helmet' && this.goreLevel !== 'high') return;
    this.severedParts.push({
      kind,
      x,
      y,
      vx: dirX * (55 + Math.random() * 65),
      vy: -(95 + Math.random() * 65),
      angle: 0,
      vAngle: dirX * (7 + Math.random() * 8),
      grounded: false,
      primaryColor,
      secondaryColor,
      headgear,
      bloodTimer: kind === 'helmet' ? 0 : 0.45,
    });
  }

  public spawnAfterimage(x: number, y: number, facing: 1 | -1, color: string, crouch: number = 0): void {
    this.afterimages.push({
      x,
      y,
      facing,
      color,
      life: 0.22,
      maxLife: 0.22,
      crouch,
    });
  }

  public update(dt: number, onBloodDrip?: (x: number, y: number) => void): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.max(0, 1 - p.drag * dt);
      p.vy *= Math.max(0, 1 - p.drag * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if ((p.kind === 'shard' || p.kind === 'spark') && p.y >= FLOOR_Y) {
        p.y = FLOOR_Y;
        p.vy *= -0.35;
        p.vx *= 0.65;
      }
    }

    for (const part of this.severedParts) {
      if (part.grounded) continue;
      part.vy += 380 * dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.angle += part.vAngle * dt;

      if (part.bloodTimer > 0) {
        part.bloodTimer -= dt;
        if (Math.random() < 0.35 && onBloodDrip) {
          onBloodDrip(part.x, part.y);
        }
      }

      if (part.y >= FLOOR_Y - 2) {
        part.y = FLOOR_Y - 2;
        if (Math.abs(part.vy) > 38) {
          part.vy = -part.vy * 0.36;
          part.vx *= 0.6;
          part.vAngle *= 0.55;
        } else {
          part.vy = 0;
          part.vx *= 0.7;
          part.vAngle = 0;
          if (Math.abs(part.vx) < 4) {
            part.vx = 0;
            part.grounded = true;
          }
        }
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      if (a.life <= 0) this.afterimages.splice(i, 1);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // Render afterimages
    for (const a of this.afterimages) {
      const alpha = (a.life / a.maxLife) * 0.42;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = a.color;
      const bx = Math.round(a.x);
      const by = Math.round(a.y);
      ctx.fillRect(bx - 4, by - 30 + a.crouch, 8, 16);
      ctx.fillRect(bx - 3, by - 36 + a.crouch, 6, 6);
      ctx.fillRect(bx - 5, by - 14 + a.crouch, 4, 14 - a.crouch);
      ctx.fillRect(bx + 1, by - 14 + a.crouch, 4, 14 - a.crouch);
      ctx.restore();
    }

    // Render severed parts (helmets, heads, arms)
    for (const part of this.severedParts) {
      ctx.save();
      ctx.translate(Math.round(part.x), Math.round(part.y));
      ctx.rotate(part.angle);
      if (part.kind === 'helmet') {
        ctx.fillStyle = part.primaryColor;
        ctx.fillRect(-4, -3, 8, 5);
        ctx.fillStyle = part.secondaryColor;
        ctx.fillRect(-5, 1, 10, 2);
        // Crest
        ctx.fillStyle = PALETTE.goldMid;
        ctx.fillRect(-1, -6, 2, 3);
      } else if (part.kind === 'head') {
        ctx.fillStyle = part.primaryColor;
        ctx.fillRect(-3, -3, 6, 6);
        ctx.fillStyle = part.secondaryColor;
        ctx.fillRect(-3, -4, 6, 2);
        ctx.fillStyle = PALETTE.bloodDeep;
        ctx.fillRect(-2, 2, 4, 2);
      } else {
        // Arm
        ctx.fillStyle = part.primaryColor;
        ctx.fillRect(-5, -2, 8, 3);
        ctx.fillStyle = part.secondaryColor;
        ctx.fillRect(3, -1, 3, 2);
        ctx.fillStyle = PALETTE.bloodBright;
        ctx.fillRect(-6, -2, 2, 3);
      }
      ctx.restore();
    }

    // Render particles
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = p.alpha * ratio;

      if (p.kind === 'cut_line' && p.angle !== undefined && p.length !== undefined) {
        const len = p.length * (0.65 + 0.35 * ratio);
        const dx = Math.cos(p.angle) * len;
        const dy = Math.sin(p.angle) * len;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = Math.max(1, Math.round(p.size * ratio));
        ctx.beginPath();
        ctx.moveTo(Math.round(p.x - dx), Math.round(p.y - dy));
        ctx.lineTo(Math.round(p.x + dx), Math.round(p.y + dy));
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        const s = p.kind === 'smoke' ? Math.max(2, Math.round(p.size * (1.3 - ratio * 0.4))) : p.size;
        ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
      }

      ctx.restore();
    }
  }
}
