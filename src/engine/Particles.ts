import { FLOOR_Y, FighterAppearance, GoreLevel, HeadgearType, WeaponId } from '../types';
import { PALETTE } from '../render/Palette';
import { getFighterSprites } from '../render/SpriteGenerator';
import { WEAPONS } from '../combat/Weapons';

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

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface CombatCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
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

export interface DroppedWeapon {
  weaponId: WeaponId;
  appearance: FighterAppearance;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  vAngle: number;
  stuck: boolean;
  bounced: boolean;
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
  public shockwaves: ShockwaveRing[] = [];
  public callouts: CombatCallout[] = [];
  public severedParts: SeveredPart[] = [];
  public droppedWeapons: DroppedWeapon[] = [];
  public afterimages: Afterimage[] = [];
  public goreLevel: GoreLevel = 'high';

  public clear(): void {
    this.particles = [];
    this.shockwaves = [];
    this.callouts = [];
    this.severedParts = [];
    this.droppedWeapons = [];
    this.afterimages = [];
  }

  public spawnShockwave(x: number, y: number, maxRadius: number, color: string, duration: number = 0.24): void {
    this.shockwaves.push({
      x,
      y,
      radius: 3,
      maxRadius,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  public spawnCallout(x: number, y: number, text: string, color: string): void {
    this.callouts.push({
      x,
      y,
      vy: -24,
      text,
      color,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  public spawnDroppedWeapon(
    weaponId: WeaponId,
    appearance: FighterAppearance,
    x: number,
    y: number,
    dirX: number
  ): void {
    this.droppedWeapons.push({
      weaponId,
      appearance: { ...appearance },
      x,
      y,
      vx: dirX * (45 + Math.random() * 55),
      vy: -(105 + Math.random() * 65),
      angle: Math.random() * Math.PI * 2,
      vAngle: dirX * (9 + Math.random() * 7),
      stuck: false,
      bounced: false,
    });
    if (this.droppedWeapons.length > 10) {
      this.droppedWeapons.shift();
    }
  }

  public spawnDeflectSparks(x: number, y: number, perfect: boolean): void {
    const count = perfect ? 34 : 14;
    const colors = perfect
      ? [PALETTE.sparkWhite, PALETTE.goldBright, PALETTE.goldMid, PALETTE.emberOrange]
      : [PALETTE.sparkWhite, PALETTE.steelBright, PALETTE.goldBright];

    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (perfect ? 70 : 40) + Math.random() * (perfect ? 175 : 95);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 28,
        gravity: 250,
        drag: 1.4,
        size: perfect && Math.random() < 0.35 ? 2 : 1,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        life: (perfect ? 0.34 : 0.2) + Math.random() * 0.25,
        maxLife: 0.55,
        kind: 'spark',
      });
    }

    if (perfect) {
      this.spawnShockwave(x, y, 26, PALETTE.goldBright, 0.22);
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        gravity: 0,
        drag: 0,
        size: 2,
        color: PALETTE.sparkWhite,
        alpha: 1,
        life: 0.16,
        maxLife: 0.16,
        kind: 'cut_line',
        angle: -0.62,
        length: 30,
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
        life: 0.18,
        maxLife: 0.18,
        kind: 'cut_line',
        angle: 0.92,
        length: 25,
      });
    }
  }

  public spawnArmorShatter(x: number, y: number, dirX: number, armorColor: string, highlight: string): void {
    for (let i = 0; i < 18; i++) {
      const a = (dirX >= 0 ? -0.4 : Math.PI + 0.4) + (Math.random() - 0.5) * 1.45;
      const spd = 70 + Math.random() * 140;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 42,
        gravity: 370,
        drag: 0.5,
        size: Math.random() < 0.5 ? 3 : 2,
        color: Math.random() < 0.45 ? highlight : armorColor,
        alpha: 1,
        life: 0.65 + Math.random() * 0.55,
        maxLife: 1.15,
        kind: 'shard',
      });
    }
    this.spawnShockwave(x, y, 20, PALETTE.steelBright, 0.2);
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
      life: 0.36,
      maxLife: 0.36,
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
        color: '#9ca6ba',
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
      life: 0.24,
      maxLife: 0.24,
      crouch,
    });
  }

  public update(
    dt: number,
    onBloodDrip?: (x: number, y: number) => void,
    onWeaponClatter?: () => void
  ): void {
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

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - s.life / s.maxLife;
      s.radius = 3 + (s.maxRadius - 3) * (1 - Math.pow(1 - p, 2));
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y += c.vy * dt;
      c.vy *= Math.max(0, 1 - dt * 3.5);
      if (c.life <= 0) this.callouts.splice(i, 1);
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

    for (const w of this.droppedWeapons) {
      if (w.stuck) continue;
      w.vy += 420 * dt;
      w.x += w.vx * dt;
      w.y += w.vy * dt;
      w.angle += w.vAngle * dt;

      if (w.y >= FLOOR_Y - 2) {
        if (!w.bounced && Math.random() < 0.55) {
          // Dramatic stick straight into the earth/snow/planks!
          w.y = FLOOR_Y - 2;
          w.vx = 0;
          w.vy = 0;
          w.vAngle = 0;
          w.angle = Math.PI * 0.5 + (Math.random() - 0.5) * 0.45;
          w.stuck = true;
          this.spawnFootDust(w.x, 0, 5);
          onWeaponClatter?.();
        } else if (Math.abs(w.vy) > 45) {
          w.bounced = true;
          w.y = FLOOR_Y - 2;
          w.vy = -w.vy * 0.34;
          w.vx *= 0.58;
          w.vAngle *= 0.45;
          onWeaponClatter?.();
        } else {
          w.y = FLOOR_Y - 1;
          w.vx = 0;
          w.vy = 0;
          w.vAngle = 0;
          w.angle = (Math.random() < 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.08;
          w.stuck = true;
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
    // Dropped weapons sticking into earth / lying on arena
    for (const w of this.droppedWeapons) {
      const pack = getFighterSprites(w.appearance);
      const sprite = pack.weapons[w.weaponId];
      const spec = WEAPONS[w.weaponId];
      ctx.save();
      ctx.translate(Math.round(w.x), Math.round(w.y));
      ctx.rotate(w.angle);
      ctx.drawImage(sprite, -spec.hiltOffset, -Math.floor(sprite.height / 2));
      ctx.restore();
    }

    // Afterimages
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

    // Severed parts
    for (const part of this.severedParts) {
      ctx.save();
      ctx.translate(Math.round(part.x), Math.round(part.y));
      ctx.rotate(part.angle);
      if (part.kind === 'helmet') {
        ctx.fillStyle = part.primaryColor;
        ctx.fillRect(-4, -3, 8, 5);
        ctx.fillStyle = part.secondaryColor;
        ctx.fillRect(-5, 1, 10, 2);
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
        ctx.fillStyle = part.primaryColor;
        ctx.fillRect(-5, -2, 8, 3);
        ctx.fillStyle = part.secondaryColor;
        ctx.fillRect(3, -1, 3, 2);
        ctx.fillStyle = PALETTE.bloodBright;
        ctx.fillRect(-6, -2, 2, 3);
      }
      ctx.restore();
    }

    // Expanding pixel shockwave rings
    for (const s of this.shockwaves) {
      const ratio = Math.max(0, s.life / s.maxLife);
      ctx.save();
      ctx.globalAlpha = ratio * 0.85;
      ctx.fillStyle = s.color;
      const steps = Math.max(16, Math.round(s.radius * 3));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = Math.round(s.x + Math.cos(a) * s.radius);
        const py = Math.round(s.y + Math.sin(a) * s.radius);
        ctx.fillRect(px, py, 1, 1);
      }
      ctx.restore();
    }

    // Particles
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

    // Floating combat callouts (crisp pixel shadow)
    for (const c of this.callouts) {
      const ratio = Math.min(1, (c.life / c.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.font = 'bold 7px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.voidInk;
      ctx.fillText(c.text, Math.round(c.x) + 1, Math.round(c.y) + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, Math.round(c.x), Math.round(c.y));
      ctx.restore();
    }
  }
}
