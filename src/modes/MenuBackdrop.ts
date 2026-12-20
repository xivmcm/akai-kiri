import { INTERNAL_HEIGHT, INTERNAL_WIDTH, SaveData } from '../types';
import { buildPlayerAppearance, PALETTE } from '../render/Palette';
import { VerletCloth } from '../render/VerletCloth';

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  color: string;
  layer: 0 | 1 | 2;
}

interface Firefly {
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  radius: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  cooldown: number;
}

interface Bird {
  x: number;
  y: number;
  speed: number;
  phase: number;
}

interface GrassBlade {
  x: number;
  y: number;
  h: number;
  phase: number;
  dark: boolean;
}

// Deterministic pseudo-random helper for organic pixel foliage & snow ridges
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

export class MenuBackdrop {
  private save: SaveData;
  private time = 0;
  private gustStrength = 0;
  private gustTimer = 2.6;

  private scarf: VerletCloth;
  private ribbon: VerletCloth;
  private bladeTassel: VerletCloth;

  private petals: Petal[] = [];
  private fireflies: Firefly[] = [];
  private grass: GrassBlade[] = [];
  private birds: Bird[] = [];
  private birdCooldown = 4.2;
  private shootingStar: ShootingStar = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 0.6,
    cooldown: 5.0,
  };

  // Pre-rendered crisp pixel layers for silky 144 FPS
  private staticLayer: HTMLCanvasElement;
  private sakuraCanopyLayer: HTMLCanvasElement;
  private sakuraTrunkLayer: HTMLCanvasElement;

  constructor(save: SaveData) {
    this.save = save;
    // Natural silky gravity so scarf drapes gracefully instead of sticking straight out!
    this.scarf = new VerletCloth(8, 3.8, 340, 178, 88);
    this.ribbon = new VerletCloth(5, 3.0, 349, 171, 65);
    this.bladeTassel = new VerletCloth(4, 2.5, 381, 175, 90);

    this.staticLayer = this.buildStaticSkyAndMountains();
    this.sakuraTrunkLayer = this.buildSakuraTrunk();
    this.sakuraCanopyLayer = this.buildOrganicSakuraCanopy();
    this.initSceneParticles();
  }

  public syncAppearance(save: SaveData): void {
    this.save = save;
  }

  private ridgeYAt(x: number): number {
    return 178 + Math.sin(x * 0.021 + 2.2) * 13 + Math.cos(x * 0.06) * 4;
  }

  /**
   * Returns the top Y surface contour of the foreground rocky mountain cliff on the right half.
   */
  private cliffTopY(x: number): number {
    if (x < 214) return INTERNAL_HEIGHT + 20;
    if (x < 268) {
      const t = (x - 214) / 54;
      const smooth = t * t * (3 - 2 * t);
      return Math.round(272 - smooth * 64);
    }
    const plateau = 208 - Math.sin((x - 268) * 0.022) * 5 - (x > 395 ? (x - 395) * 0.14 : 0);
    return Math.round(plateau);
  }

  private initSceneParticles(): void {
    this.petals = [];
    for (let i = 0; i < 68; i++) {
      const layer = (i % 3) as 0 | 1 | 2;
      this.petals.push({
        x: Math.random() * INTERNAL_WIDTH,
        y: Math.random() * INTERNAL_HEIGHT,
        vx: -(12 + layer * 9 + Math.random() * 14),
        vy: 7 + layer * 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        size: layer === 2 ? 2 : 1,
        color:
          layer === 0
            ? '#9e546e'
            : Math.random() < 0.55
              ? PALETTE.sakuraPink
              : PALETTE.sakuraLight,
        layer,
      });
    }

    this.fireflies = [];
    for (let i = 0; i < 15; i++) {
      this.fireflies.push({
        baseX: 224 + Math.random() * 206,
        baseY: 162 + Math.random() * 72,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 1.1,
        radius: 6 + Math.random() * 12,
      });
    }

    this.grass = [];
    for (let x = 232; x < INTERNAL_WIDTH - 24; x += 4) {
      const gy = this.cliffTopY(x);
      if (Math.random() < 0.82) {
        this.grass.push({
          x,
          y: gy,
          h: 5 + Math.floor(Math.random() * 8),
          phase: x * 0.17 + Math.random(),
          dark: Math.random() < 0.45,
        });
      }
    }
  }

  private buildStaticSkyAndMountains(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = INTERNAL_WIDTH;
    c.height = INTERNAL_HEIGHT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // 1. Ukiyo-e Bayer-dithered twilight night sky gradient
    const skyColors = [
      '#060711',
      '#0a0d1d',
      '#10152b',
      '#181e3b',
      '#22284a',
      '#2f2d4f',
      '#403352',
      '#543b54',
    ];
    const bandH = Math.ceil(206 / skyColors.length);
    for (let i = 0; i < skyColors.length; i++) {
      const y0 = i * bandH;
      ctx.fillStyle = skyColors[i];
      ctx.fillRect(0, y0, INTERNAL_WIDTH, bandH + 1);
      if (i > 0) {
        ctx.fillStyle = skyColors[i - 1];
        for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
          ctx.fillRect(x, y0, 1, 1);
          ctx.fillRect(x + 1, y0 + 1, 1, 1);
        }
        for (let x = 0; x < INTERNAL_WIDTH; x += 4) {
          ctx.fillRect(x, y0 + 2, 1, 1);
        }
      }
    }
    ctx.fillStyle = '#0c0e1c';
    ctx.fillRect(0, 195, INTERNAL_WIDTH, INTERNAL_HEIGHT - 195);

    // 2. Iconic distant snow-capped Fuji peak with organically jagged glacial snowline!
    const peakX = 176;
    const peakTopY = 98;
    for (let y = peakTopY; y < 196; y++) {
      const dy = y - peakTopY;
      const halfW = Math.round(6 + Math.pow(dy, 1.24) * 0.44);
      // Base misty indigo-blue volcanic cone
      ctx.fillStyle = '#191f38';
      ctx.fillRect(peakX - halfW, y, halfW * 2, 1);
      // Soft moonlit right-hand slope catching moonlight
      ctx.fillStyle = '#283254';
      ctx.fillRect(peakX + Math.floor(halfW * 0.25), y, Math.ceil(halfW * 0.75), 1);

      // Jagged glacial snow fingers draping organically down the slopes!
      if (dy < 36) {
        for (let x = peakX - halfW; x <= peakX + halfW; x++) {
          const nx = (x - peakX) / Math.max(1, halfW); // -1..1
          const snowLimit =
            21 +
            Math.sin(nx * 11.5) * 6 +
            Math.cos(nx * 23) * 3 +
            (nx > 0 ? 4 : -2);
          if (dy < snowLimit) {
            const onLitSide = nx > -0.08 + Math.sin(dy * 0.35) * 0.08;
            ctx.fillStyle = onLitSide ? '#dce6f5' : '#8e9ebd';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
    }

    // 3. Far layered mountain range silhouettes across horizon
    ctx.fillStyle = '#14192e';
    for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
      const h =
        54 +
        Math.sin(x * 0.017 + 0.5) * 18 +
        Math.cos(x * 0.043) * 7 +
        (x > 310 ? 12 : 0);
      ctx.fillRect(x, Math.round(218 - h), 2, Math.round(h));
    }

    // 4. Mid-ground pine-covered valley ridge (hosts grounded Crimson Pagoda!)
    ctx.fillStyle = '#0d1122';
    for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
      const ry = Math.round(this.ridgeYAt(x));
      ctx.fillRect(x, ry, 2, INTERNAL_HEIGHT - ry);
      if (x % 6 === 0 && x < 285 && Math.abs(x - 224) > 16) {
        ctx.fillRect(x, ry - 5, 2, 5);
        ctx.fillRect(x - 1, ry - 3, 4, 3);
      }
    }

    // 5. Distant Crimson Pagoda firmly grounded on a stone terrace hill at x = 224!
    const px = 224;
    const ridgeBase = Math.round(this.ridgeYAt(px));
    const terraceY = ridgeBase - 5;
    // Rocky temple hillock & stone terrace base connecting seamlessly into ridge!
    ctx.fillStyle = '#0b0e1c';
    for (let y = terraceY; y <= ridgeBase + 8; y++) {
      const spread = 14 + (y - terraceY) * 2;
      ctx.fillRect(px - spread, y, spread * 2, 1);
    }
    ctx.fillStyle = '#1a2036';
    ctx.fillRect(px - 14, terraceY, 28, 2); // Moonlit stone terrace rim

    // 3-tier Pagoda silhouette seated directly on terraceY
    ctx.fillStyle = '#070811';
    for (let tier = 0; tier < 3; tier++) {
      const ty = terraceY - 9 - tier * 10;
      const tw = 24 - tier * 4;
      ctx.fillRect(px - Math.floor(tw / 2) + 3, ty + 3, tw - 6, 7);
      ctx.fillRect(px - Math.floor(tw / 2), ty, tw, 4);
      // Curved upturned eaves
      ctx.fillRect(px - Math.floor(tw / 2) - 3, ty - 1, 4, 2);
      ctx.fillRect(px + Math.floor(tw / 2) - 1, ty - 1, 4, 2);
    }
    // Sorin spire
    ctx.fillRect(px - 1, terraceY - 41, 2, 12);

    return c;
  }

  /**
   * Pre-renders an organic, gracefully curving, gnarled ancient Sakura trunk & branches along the right edge.
   */
  private buildSakuraTrunk(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = INTERNAL_WIDTH;
    c.height = INTERNAL_HEIGHT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const trunkBaseY = this.cliffTopY(452) + 18;

    // 1. Gently leaning, knotted organic main trunk rising from bottom-right cliff!
    for (let y = 58; y < INTERNAL_HEIGHT; y++) {
      const t = (y - 58) / (INTERNAL_HEIGHT - 58); // 0 top .. 1 bottom
      const curveX = 446 + Math.sin(t * 2.6) * 8 + (t > 0.72 ? (t - 0.72) * 26 : 0);
      const flare = y > trunkBaseY - 26 ? Math.pow((y - (trunkBaseY - 26)) / 26, 1.5) * 14 : 0;
      const width = Math.round(16 + t * 14 + flare);
      const leftX = Math.round(curveX - width * 0.45);

      ctx.fillStyle = '#110a12';
      ctx.fillRect(leftX, y, width + 18, 1);

      // Textured bark ridges & soft moonlit rim on left edge facing the moon!
      const barkNoise = Math.sin(y * 0.37) + Math.cos(y * 0.19);
      ctx.fillStyle = '#241724';
      ctx.fillRect(leftX, y, Math.max(2, Math.round(4 + barkNoise)), 1);
      if (barkNoise > 0.2) {
        ctx.fillStyle = '#3b283b';
        ctx.fillRect(leftX, y, 2, 1);
      }
      if (y % 7 === 0) {
        ctx.fillStyle = '#1c121c';
        ctx.fillRect(leftX + 5, y, 5, 1);
      }
    }

    // Sweeping exposed roots hugging the rocky cliff slope to the left
    for (let i = 0; i < 34; i++) {
      const t = i / 33;
      const rx = Math.round(444 - t * 34);
      const ry = Math.round(this.cliffTopY(rx) - 3 + t * 10);
      const h = Math.max(2, Math.round(8 * (1 - t * 0.72)));
      ctx.fillStyle = '#110a12';
      ctx.fillRect(rx, ry, 3, h);
      ctx.fillStyle = '#2a1c2a';
      ctx.fillRect(rx, ry, 2, 1);
    }

    // 2. Twisted gnarled overhanging boughs arching dramatically over the seated samurai!
    const drawBranch = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      arch: number,
      wStart: number,
      wEnd: number
    ) => {
      const steps = 42;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const bx = Math.round(x0 + (x1 - x0) * t);
        const by = Math.round(y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * arch + Math.sin(t * 7) * 1.4);
        const w = Math.max(1, Math.round(wStart + (wEnd - wStart) * t));
        ctx.fillStyle = '#110a12';
        ctx.fillRect(bx, by, w + 1, w);
        if (w >= 3) {
          ctx.fillStyle = '#2b1c2a';
          ctx.fillRect(bx, by, w, 1);
        }
      }
    };

    drawBranch(448, 86, 314, 52, 22, 8, 2);   // Main sweeping bough toward moon
    drawBranch(392, 62, 344, 26, 8, 5, 1);    // Upper fork
    drawBranch(450, 114, 366, 98, 12, 6, 1);  // Lower graceful framing branch
    drawBranch(412, 99, 386, 122, -4, 3, 1);  // Hanging twig

    return c;
  }

  /**
   * Pre-renders authentic painterly pixel-art Sakura blossom clusters with jagged leafy edges,
   * dappled individual petals, and dark gaps (ZERO circular bubble spheres!).
   */
  private buildOrganicSakuraCanopy(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = INTERNAL_WIDTH;
    c.height = INTERNAL_HEIGHT;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    // Irregular overlapping cloud anchor lobes forming a natural sweeping Japanese cherry canopy
    const lobes: Array<[number, number, number, number]> = [
      // [cx, cy, rx, ry]
      [464, 24, 38, 22],
      [424, 26, 30, 19],
      [386, 34, 26, 16],
      [350, 44, 22, 13],
      [322, 54, 15, 10],
      [458, 58, 34, 20],
      [418, 66, 26, 15],
      [382, 74, 20, 12],
      [454, 96, 28, 16],
      [414, 102, 22, 13],
      [378, 108, 15, 10],
      [402, 122, 12, 8],
    ];

    // Evaluate organic noisy distance field pixel-by-pixel for authentic hand-dithered foliage!
    for (let y = 0; y < 145; y++) {
      for (let x = 285; x < INTERNAL_WIDTH; x++) {
        let bestDensity = 0;
        let moonExposure = 0;

        for (let i = 0; i < lobes.length; i++) {
          const [lx, ly, rx, ry] = lobes[i];
          const dx = (x - lx) / rx;
          const dy = (y - ly) / ry;
          const d2 = dx * dx + dy * dy;
          if (d2 < 1.15) {
            const val = 1.0 - Math.sqrt(d2);
            if (val > bestDensity) {
              bestDensity = val;
              // Left & upper pixels face the moonlight!
              moonExposure = -dx * 0.65 - dy * 0.45;
            }
          }
        }

        if (bestDensity <= 0.02) continue;

        // Multi-frequency pixel foliage noise creates jagged blossom sprigs instead of smooth circles!
        const n1 = hash2(Math.floor(x / 2), Math.floor(y / 2));
        const n2 = hash2(x, y);
        const foliage = bestDensity + (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.2;

        if (foliage < 0.2) continue;

        // Occasional tiny sky peep-holes inside canopy for airy authentic look
        if (foliage < 0.34 && n2 < 0.35) continue;

        // 5-tone Japanese sakura shading: deep burgundy shadow -> rose -> sakura pink -> moonlit blush
        const light = foliage * 0.7 + moonExposure * 0.52 + (n1 - 0.5) * 0.35;
        if (light < 0.22) {
          ctx.fillStyle = '#2d1222';
        } else if (light < 0.42) {
          ctx.fillStyle = '#5e233d';
        } else if (light < 0.65) {
          ctx.fillStyle = '#a8476a';
        } else if (light < 0.88) {
          ctx.fillStyle = PALETTE.sakuraPink;
        } else {
          ctx.fillStyle = PALETTE.sakuraLight;
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }

    // Scattered delicate detached blossom specks right below lower foliage edge
    for (let i = 0; i < 48; i++) {
      const sx = 308 + Math.floor(hash2(i, 19) * 168);
      const sy = 44 + Math.floor(hash2(i, 73) * 86);
      if (hash2(sx, sy) > 0.45) {
        ctx.fillStyle = i % 3 === 0 ? PALETTE.sakuraLight : PALETTE.sakuraPink;
        ctx.fillRect(sx, sy, 2, 1);
      }
    }

    return c;
  }

  public update(dt: number): void {
    this.time += dt;

    // Periodic mountain wind gusts sweeping across the cliff!
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustStrength = 1.0;
      this.gustTimer = 4.8 + Math.random() * 4.2;
    }
    if (this.gustStrength > 0) {
      this.gustStrength = Math.max(0, this.gustStrength - dt * 0.52);
    }

    // Gentle breeze + dramatic wind gust lifts scarf organically
    const activeWind = -14 - this.gustStrength * 44 + Math.sin(this.time * 1.5) * 9;

    const breatheY = Math.sin(this.time * 1.45) * 0.8;
    this.scarf.update(340, 178 + breatheY, activeWind, dt, this.time);
    this.ribbon.update(350, 170 + breatheY, activeWind * 1.15, dt, this.time + 0.8);
    this.bladeTassel.update(379, 176, activeWind * 0.8, dt, this.time + 1.9);

    for (const p of this.petals) {
      p.phase += dt * (2.6 + p.layer * 0.7);
      const gustPush = this.gustStrength * (36 + p.layer * 20);
      const swayX = Math.sin(p.phase) * 9;
      const swayY = Math.cos(p.phase * 0.8) * 5;
      p.x += (p.vx - gustPush + swayX) * dt;
      p.y += (p.vy + swayY) * dt;

      if (p.x < -10 || p.y > INTERNAL_HEIGHT + 10) {
        if (Math.random() < 0.75) {
          p.x = 320 + Math.random() * 165;
          p.y = 20 + Math.random() * 98;
        } else {
          p.x = INTERNAL_WIDTH + 6;
          p.y = Math.random() * 170;
        }
      }
    }

    if (!this.shootingStar.active) {
      this.shootingStar.cooldown -= dt;
      if (this.shootingStar.cooldown <= 0) {
        this.shootingStar.active = true;
        this.shootingStar.x = 120 + Math.random() * 200;
        this.shootingStar.y = 14 + Math.random() * 44;
        this.shootingStar.vx = -(180 + Math.random() * 90);
        this.shootingStar.vy = 55 + Math.random() * 35;
        this.shootingStar.life = 0.45 + Math.random() * 0.25;
        this.shootingStar.maxLife = this.shootingStar.life;
        this.shootingStar.cooldown = 7 + Math.random() * 8;
      }
    } else {
      this.shootingStar.x += this.shootingStar.vx * dt;
      this.shootingStar.y += this.shootingStar.vy * dt;
      this.shootingStar.life -= dt;
      if (this.shootingStar.life <= 0) this.shootingStar.active = false;
    }

    this.birdCooldown -= dt;
    if (this.birdCooldown <= 0 && this.birds.length === 0) {
      const baseY = 64 + Math.random() * 46;
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        this.birds.push({
          x: INTERNAL_WIDTH + 12 + i * 15,
          y: baseY + (i % 2 === 0 ? -i * 3 : i * 3),
          speed: 22 + Math.random() * 7,
          phase: i * 1.1,
        });
      }
      this.birdCooldown = 9 + Math.random() * 8;
    }
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const b = this.birds[i];
      b.x -= b.speed * dt;
      b.phase += dt * 7.5;
      if (b.x < -20) this.birds.splice(i, 1);
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    // 1. Pre-rendered twilight sky, Fuji & grounded distant Pagoda ridge
    ctx.drawImage(this.staticLayer, 0, 0);

    // 2. Twinkling stars & shooting stars
    this.renderStars(ctx);

    // 3. Giant Full Moon & drifting clouds
    this.renderMoonAndClouds(ctx);

    // 4. Distant valley birds
    this.renderBirds(ctx);

    // 5. Distant Pagoda & village lights
    this.renderDistantLights(ctx);

    // 6. Sea of drifting valley clouds below the cliff
    this.renderValleyMist(ctx);

    // 7. Far-layer petals
    this.renderPetals(ctx, 0);

    // 8. Foreground rocky mountain cliff overlook
    this.renderCliffOverlook(ctx);

    // 9. Weathered glowing Stone Lantern (Tōrō)
    this.renderStoneLantern(ctx, 276, this.cliffTopY(276));

    // 10. Swaying cliff grass behind warrior
    this.renderGrass(ctx, true);

    // 11. Planted weapon + sculpted Seated Samurai seen from behind!
    this.renderPlantedWeapon(ctx, 376, this.cliffTopY(376));
    this.renderSeatedSamurai(ctx, 344, this.cliffTopY(344) + 3);

    // 12. Foreground cliff grass & warm fireflies
    this.renderGrass(ctx, false);
    this.renderFireflies(ctx);

    // 13. Gnarled Sakura trunk + gently swaying organic pixel-art blossom canopy!
    ctx.drawImage(this.sakuraTrunkLayer, 0, 0);
    const canopySwayX = Math.round(Math.sin(this.time * 1.35) * 1.6 - this.gustStrength * 3.0);
    const canopySwayY = Math.round(Math.cos(this.time * 1.1) * 0.8);
    ctx.drawImage(this.sakuraCanopyLayer, canopySwayX, canopySwayY);

    // 14. Mid & foreground swirling sakura petals
    this.renderPetals(ctx, 1);
    this.renderPetals(ctx, 2);

    // 15. Subtle left-side scrim for razor-crisp menu readability
    const scrim = ctx.createLinearGradient(0, 0, 232, 0);
    scrim.addColorStop(0, 'rgba(7, 6, 12, 0.78)');
    scrim.addColorStop(0.72, 'rgba(7, 6, 12, 0.34)');
    scrim.addColorStop(1, 'rgba(7, 6, 12, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, 232, INTERNAL_HEIGHT);

    ctx.fillStyle = 'rgba(6, 5, 10, 0.28)';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, 10);
    ctx.fillRect(0, INTERNAL_HEIGHT - 10, INTERNAL_WIDTH, 10);
  }

  private renderStars(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < 52; i++) {
      const sx = (i * 89 + 17) % INTERNAL_WIDTH;
      const sy = (i * 37 + 9) % 132;
      const twinkle = Math.sin(this.time * 2.1 + i * 1.7);
      if (twinkle > -0.15) {
        ctx.fillStyle =
          twinkle > 0.78
            ? PALETTE.sparkWhite
            : twinkle > 0.3
              ? PALETTE.moonSilver
              : '#657396';
        ctx.fillRect(sx, sy, 1, 1);
      }
    }

    if (this.shootingStar.active) {
      const s = this.shootingStar;
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.save();
      for (let i = 0; i < 10; i++) {
        const px = Math.round(s.x - s.vx * 0.005 * i);
        const py = Math.round(s.y - s.vy * 0.005 * i);
        ctx.fillStyle = i < 3 ? PALETTE.sparkWhite : PALETTE.moonSilver;
        ctx.globalAlpha = alpha * (1 - i / 10);
        ctx.fillRect(px, py, i < 2 ? 2 : 1, 1);
      }
      ctx.restore();
    }
  }

  private renderMoonAndClouds(ctx: CanvasRenderingContext2D): void {
    const mx = 286;
    const my = 74;

    this.drawPixelCircle(ctx, mx, my, 52, 'rgba(186, 204, 238, 0.05)');
    this.drawPixelCircle(ctx, mx, my, 38, 'rgba(210, 224, 245, 0.09)');
    this.drawPixelCircle(ctx, mx, my, 29, 'rgba(228, 236, 248, 0.16)');

    this.drawPixelCircle(ctx, mx, my, 23, '#d6deeb');
    this.drawPixelCircle(ctx, mx - 1, my - 1, 20, '#f0ecdf');
    this.drawPixelCircle(ctx, mx - 3, my - 3, 15, '#faf6ea');
    this.drawPixelCircle(ctx, mx + 6, my - 4, 5, 'rgba(165, 178, 204, 0.32)');
    this.drawPixelCircle(ctx, mx - 7, my + 5, 4, 'rgba(165, 178, 204, 0.25)');
    this.drawPixelCircle(ctx, mx + 2, my + 8, 3, 'rgba(165, 178, 204, 0.22)');

    const c1 = Math.round((this.time * 5.2) % (INTERNAL_WIDTH + 180));
    const c2 = Math.round((this.time * 3.1 + 210) % (INTERNAL_WIDTH + 180));
    ctx.fillStyle = 'rgba(17, 22, 42, 0.52)';
    this.drawCloudStrip(ctx, INTERNAL_WIDTH + 80 - c1, 82, 92);
    ctx.fillStyle = 'rgba(28, 34, 62, 0.40)';
    this.drawCloudStrip(ctx, INTERNAL_WIDTH + 80 - c2, 54, 78);
  }

  private drawCloudStrip(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    ctx.fillRect(Math.round(x), Math.round(y), w, 5);
    ctx.fillRect(Math.round(x + 14), Math.round(y - 3), Math.round(w * 0.65), 3);
    ctx.fillRect(Math.round(x + 26), Math.round(y - 5), Math.round(w * 0.35), 2);
    ctx.fillRect(Math.round(x + 8), Math.round(y + 5), Math.round(w * 0.8), 2);
  }

  private renderBirds(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#0a0d1a';
    for (const b of this.birds) {
      const bx = Math.round(b.x);
      const by = Math.round(b.y + Math.sin(b.phase * 0.5) * 2);
      const flap = Math.sin(b.phase) > 0 ? -1 : 1;
      ctx.fillRect(bx, by, 3, 1);
      ctx.fillRect(bx - 2, by + flap, 2, 1);
      ctx.fillRect(bx + 3, by + flap, 2, 1);
    }
  }

  private renderDistantLights(ctx: CanvasRenderingContext2D): void {
    const px = 224;
    const terraceY = Math.round(this.ridgeYAt(px)) - 5;
    const pulse = 0.72 + Math.sin(this.time * 5.5) * 0.25;
    ctx.save();
    ctx.globalAlpha = pulse;
    for (let tier = 0; tier < 3; tier++) {
      const wy = terraceY - 5 - tier * 10;
      this.drawPixelCircle(ctx, px, wy + 1, 5, 'rgba(232, 82, 54, 0.14)');
      ctx.fillStyle = PALETTE.crimsonGlow;
      ctx.fillRect(px - 2, wy, 1, 2);
      ctx.fillRect(px + 1, wy, 1, 2);
      ctx.fillStyle = PALETTE.flameYellow;
      ctx.fillRect(px - 2, wy, 1, 1);
    }
    ctx.restore();

    const villageLights: Array<[number, number]> = [
      [148, 212],
      [158, 216],
      [172, 208],
      [196, 198],
      [208, 192],
      [216, 186],
    ];
    for (let i = 0; i < villageLights.length; i++) {
      const [lx, ly] = villageLights[i];
      const glow = 0.5 + Math.sin(this.time * 4 + i * 2.1) * 0.35;
      ctx.fillStyle = `rgba(247, 182, 67, ${glow.toFixed(2)})`;
      ctx.fillRect(lx, ly, 1, 1);
    }
  }

  private renderValleyMist(ctx: CanvasRenderingContext2D): void {
    const s1 = Math.round((this.time * 8) % 160);
    const s2 = Math.round((this.time * 13) % 140);

    ctx.fillStyle = 'rgba(138, 158, 196, 0.11)';
    for (let x = -160; x < INTERNAL_WIDTH + 160; x += 160) {
      this.drawCloudStrip(ctx, x - s1, 196, 118);
      this.drawCloudStrip(ctx, x + 55 - s1, 212, 128);
    }

    ctx.fillStyle = 'rgba(176, 196, 228, 0.085)';
    for (let x = -140; x < INTERNAL_WIDTH + 140; x += 140) {
      this.drawCloudStrip(ctx, x - s2, 232, 108);
      this.drawCloudStrip(ctx, x + 42 - s2, 248, 120);
    }
  }

  private renderCliffOverlook(ctx: CanvasRenderingContext2D): void {
    for (let x = 214; x < INTERNAL_WIDTH; x += 2) {
      const topY = this.cliffTopY(x);
      ctx.fillStyle = '#0d0e17';
      ctx.fillRect(x, topY, 2, INTERNAL_HEIGHT - topY);

      ctx.fillStyle = '#182426';
      ctx.fillRect(x, topY, 2, 5);
      ctx.fillStyle = x < 312 ? '#4d6178' : '#2e4447';
      ctx.fillRect(x, topY, 2, 1);

      if (topY + 12 < INTERNAL_HEIGHT) {
        ctx.fillStyle = '#161826';
        const ledgeOffset = Math.round(Math.sin(x * 0.06) * 5);
        ctx.fillRect(x, topY + 10 + ledgeOffset, 2, 8);
        ctx.fillStyle = '#22263b';
        ctx.fillRect(x, topY + 10 + ledgeOffset, 2, 1);
      }
      if (topY + 32 < INTERNAL_HEIGHT) {
        ctx.fillStyle = '#11131f';
        const ledge2 = Math.round(Math.cos(x * 0.045) * 6);
        ctx.fillRect(x, topY + 30 + ledge2, 2, 14);
      }
    }

    for (let x = 256; x < 445; x += 17) {
      const y = this.cliffTopY(x) + 2 + (x % 3);
      ctx.fillStyle = x % 2 === 0 ? PALETTE.sakuraPink : '#9e546e';
      ctx.fillRect(x, y, 2, 1);
    }
  }

  private renderStoneLantern(ctx: CanvasRenderingContext2D, x: number, groundY: number): void {
    const flicker = Math.sin(this.time * 12) * 1.5 + Math.cos(this.time * 19) * 0.8;

    this.drawPixelCircle(ctx, x, groundY - 25, 28 + flicker, 'rgba(247, 178, 68, 0.07)');
    this.drawPixelCircle(ctx, x, groundY - 25, 16 + flicker * 0.6, 'rgba(247, 178, 68, 0.14)');
    this.drawPixelCircle(ctx, x, groundY - 25, 8, 'rgba(255, 224, 140, 0.22)');

    ctx.fillStyle = '#242938';
    ctx.fillRect(x - 7, groundY - 3, 14, 4);
    ctx.fillRect(x - 4, groundY - 19, 8, 16);
    ctx.fillStyle = '#384057';
    ctx.fillRect(x - 4, groundY - 19, 2, 16);
    ctx.fillRect(x - 7, groundY - 21, 14, 2);
    ctx.fillStyle = '#1c202e';
    ctx.fillRect(x - 6, groundY - 29, 12, 8);
    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(x - 3, groundY - 28, 6, 6);
    ctx.fillStyle = PALETTE.flameYellow;
    ctx.fillRect(x - 2, groundY - 27, 4, 4);
    ctx.fillStyle = PALETTE.sparkWhite;
    ctx.fillRect(x - 1, groundY - 26, 2, 2);
    ctx.fillStyle = '#2a3042';
    ctx.fillRect(x - 9, groundY - 31, 18, 2);
    ctx.fillRect(x - 7, groundY - 33, 14, 2);
    ctx.fillRect(x - 4, groundY - 35, 8, 2);
    ctx.fillStyle = '#4e5a78';
    ctx.fillRect(x - 8, groundY - 31, 12, 1);
    ctx.fillRect(x - 1, groundY - 37, 2, 2);
  }

  private renderPlantedWeapon(ctx: CanvasRenderingContext2D, x: number, groundY: number): void {
    const app = buildPlayerAppearance(
      this.save.equippedHaori,
      this.save.equippedSaya,
      this.save.equippedSlash,
      this.save.upgrades.startHelmet
    );
    const wep = this.save.equippedWeapon;

    const gleamCycle = (this.time * 0.45) % 2.4;
    const gleamT = gleamCycle < 0.65 ? gleamCycle / 0.65 : -1;

    ctx.save();
    ctx.translate(x, groundY + 2);
    ctx.rotate(0.16);

    if (wep === 'naginata') {
      ctx.fillStyle = '#3b1e16';
      ctx.fillRect(-1, -46, 3, 46);
      ctx.fillStyle = '#633528';
      ctx.fillRect(-1, -46, 1, 46);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(-2, -49, 5, 4);
      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(-1, -68, 3, 19);
      ctx.fillStyle = PALETTE.steelBright;
      ctx.fillRect(-2, -68, 1, 19);
      ctx.fillStyle = PALETTE.sparkWhite;
      ctx.fillRect(-2, -71, 2, 4);
    } else if (wep === 'odachi') {
      ctx.fillStyle = PALETTE.steelDark;
      ctx.fillRect(-2, -40, 4, 40);
      ctx.fillStyle = PALETTE.steelBright;
      ctx.fillRect(-2, -40, 1, 40);
      if (gleamT >= 0) {
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(-2, Math.round(-4 - gleamT * 34), 4, 3);
      }
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(-5, -42, 10, 2);
      ctx.fillStyle = PALETTE.voidInk;
      ctx.fillRect(-2, -59, 4, 17);
      for (let ty = -57; ty < -43; ty += 3) {
        ctx.fillStyle = PALETTE.bloodBright;
        ctx.fillRect(-1, ty, 2, 1);
      }
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(-2, -61, 4, 2);
    } else {
      const bladeH = wep === 'wakizashi' ? 24 : 33;
      ctx.fillStyle = PALETTE.steelMid;
      ctx.fillRect(-1, -bladeH, 3, bladeH);
      ctx.fillStyle = PALETTE.steelBright;
      ctx.fillRect(-1, -bladeH, 1, bladeH);
      if (gleamT >= 0) {
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(-1, Math.round(-3 - gleamT * (bladeH - 5)), 3, 2);
      }
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(-4, -bladeH - 2, 8, 2);
      ctx.fillStyle = PALETTE.voidInk;
      ctx.fillRect(-1, -bladeH - 13, 3, 11);
      for (let ty = -bladeH - 11; ty < -bladeH - 3; ty += 2) {
        ctx.fillStyle = app.obi;
        ctx.fillRect(0, ty, 1, 1);
      }
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(-1, -bladeH - 15, 3, 2);

      if (wep === 'wakizashi') {
        ctx.rotate(-0.38);
        ctx.fillStyle = PALETTE.steelMid;
        ctx.fillRect(4, -22, 2, 22);
        ctx.fillStyle = PALETTE.steelBright;
        ctx.fillRect(4, -22, 1, 22);
        ctx.fillStyle = PALETTE.steelBright;
        ctx.fillRect(2, -24, 6, 2);
        ctx.fillStyle = PALETTE.voidInk;
        ctx.fillRect(4, -32, 2, 8);
      }
    }

    ctx.restore();
    this.bladeTassel.render(ctx, PALETTE.crimsonGlow, PALETTE.bloodDeep, 1);
  }

  /**
   * Sculpted, anatomical pixel-art silhouette of our Samurai seated cross-legged (Agura)
   * with his back to us, gazing quietly out across the moonlit mountain valley.
   */
  private renderSeatedSamurai(ctx: CanvasRenderingContext2D, cx: number, groundY: number): void {
    const app = buildPlayerAppearance(
      this.save.equippedHaori,
      this.save.equippedSaya,
      this.save.equippedSlash,
      this.save.upgrades.startHelmet
    );
    const hasHelmet = this.save.upgrades.startHelmet;
    const hasCuirass = this.save.upgrades.startCuirass;
    const breathe = Math.round(Math.sin(this.time * 1.45) * 0.85);

    // Grounded contact shadow beneath seated legs
    ctx.fillStyle = 'rgba(5, 5, 10, 0.58)';
    ctx.fillRect(cx - 21, groundY - 2, 42, 4);

    // 1. Broad triangular seated crossed-legs (Agura) Hakama silhouette!
    ctx.fillStyle = app.kimonoShadow;
    ctx.fillRect(cx - 19, groundY - 7, 38, 7);
    ctx.fillRect(cx - 17, groundY - 11, 34, 4);
    ctx.fillStyle = app.kimono;
    ctx.fillRect(cx - 17, groundY - 8, 22, 6);
    ctx.fillRect(cx - 14, groundY - 12, 22, 4);
    // Natural folded knee highlights & hakama crease lines
    ctx.fillStyle = '#38435e';
    ctx.fillRect(cx - 18, groundY - 8, 2, 5);
    ctx.fillRect(cx - 15, groundY - 11, 4, 1);
    ctx.fillStyle = PALETTE.voidInk;
    ctx.fillRect(cx - 6, groundY - 10, 2, 9);
    ctx.fillRect(cx + 5, groundY - 10, 2, 9);

    // 2. Lacquered Saya scabbard resting naturally behind left hip
    ctx.save();
    ctx.translate(cx - 12, groundY - 11);
    ctx.rotate(-0.26);
    ctx.fillStyle = app.saya;
    ctx.fillRect(-19, 0, 26, 3);
    ctx.fillStyle = PALETTE.voidInk;
    ctx.fillRect(-19, 2, 26, 1);
    ctx.fillStyle = app.sayaAccent;
    ctx.fillRect(-19, 0, 4, 3);
    ctx.fillRect(-3, -1, 4, 4);
    ctx.restore();

    // 3. Sculpted Samurai Back with natural sloped trapezius shoulders & draping arms!
    const torsoY = groundY - 31 + breathe;
    if (hasCuirass) {
      // Tapered armored back (Do) with rounded shoulders & sode guards
      ctx.fillStyle = app.armor;
      ctx.fillRect(cx - 8, torsoY, 16, 2);
      ctx.fillRect(cx - 11, torsoY + 2, 22, 16);
      ctx.fillStyle = PALETTE.voidInk;
      ctx.fillRect(cx + 3, torsoY + 2, 8, 16);
      // Curved shoulder sode armor sloping down arms to knees
      ctx.fillStyle = app.armor;
      ctx.fillRect(cx - 14, torsoY + 3, 4, 10);
      ctx.fillRect(cx - 15, torsoY + 8, 3, 7);
      ctx.fillRect(cx + 10, torsoY + 3, 4, 10);
      ctx.fillRect(cx + 12, torsoY + 8, 3, 7);
      ctx.fillStyle = app.armorHighlight;
      ctx.fillRect(cx - 14, torsoY + 3, 1, 9);
      for (let ly = torsoY + 4; ly < torsoY + 16; ly += 3) {
        ctx.fillStyle = app.armorHighlight;
        ctx.fillRect(cx - 10, ly, 13, 1);
        ctx.fillStyle = PALETTE.voidInk;
        ctx.fillRect(cx - 11, ly + 1, 22, 1);
      }
      ctx.fillStyle = app.haoriTrim;
      ctx.fillRect(cx - 4, torsoY + 3, 1, 13);
      ctx.fillRect(cx + 3, torsoY + 3, 1, 13);
    } else {
      // Sculpted flowing Haori back: tapered shoulders -> wide draping sleeves -> calm folds!
      ctx.fillStyle = app.haori;
      ctx.fillRect(cx - 7, torsoY, 14, 2);       // Sloped upper trapezius
      ctx.fillRect(cx - 11, torsoY + 2, 22, 3);  // Broad shoulders
      ctx.fillRect(cx - 12, torsoY + 5, 24, 15); // Draped coat body
      // Right-side shadow fold (away from moonlight)
      ctx.fillStyle = app.haoriShadow;
      ctx.fillRect(cx + 2, torsoY + 2, 9, 3);
      ctx.fillRect(cx + 2, torsoY + 5, 10, 15);
      // Natural curved arms/sleeves resting downward toward folded knees
      ctx.fillStyle = app.haori;
      ctx.fillRect(cx - 14, torsoY + 4, 3, 11);
      ctx.fillRect(cx - 16, torsoY + 9, 3, 9);
      ctx.fillStyle = app.haoriShadow;
      ctx.fillRect(cx + 11, torsoY + 4, 3, 11);
      ctx.fillRect(cx + 13, torsoY + 9, 3, 9);
      // Soft natural lunar rim light (cool slate-blue, not harsh stark white!)
      ctx.fillStyle = '#5c6e91';
      ctx.fillRect(cx - 11, torsoY + 2, 5, 1);
      ctx.fillRect(cx - 14, torsoY + 4, 1, 7);
      ctx.fillRect(cx - 16, torsoY + 9, 1, 7);
      // Back center seam & trim hem
      ctx.fillStyle = app.haoriShadow;
      ctx.fillRect(cx, torsoY + 2, 1, 15);
      ctx.fillStyle = app.haoriTrim;
      ctx.fillRect(cx - 12, torsoY + 18, 24, 2);
      // Clan Crest (Mon) centered neatly on upper back
      ctx.fillStyle = app.haoriTrim;
      ctx.fillRect(cx - 2, torsoY + 5, 4, 1);
      ctx.fillRect(cx - 3, torsoY + 6, 1, 3);
      ctx.fillRect(cx + 2, torsoY + 6, 1, 3);
      ctx.fillRect(cx - 2, torsoY + 9, 4, 1);
      ctx.fillStyle = PALETTE.crimsonGlow;
      ctx.fillRect(cx - 1, torsoY + 7, 2, 1);
    }

    // Obi sash & back knot resting snugly above hips
    ctx.fillStyle = app.obi;
    ctx.fillRect(cx - 12, groundY - 14 + breathe, 24, 3);
    ctx.fillStyle = PALETTE.voidInk;
    ctx.fillRect(cx - 12, groundY - 11 + breathe, 24, 1);
    ctx.fillStyle = app.haoriTrim;
    ctx.fillRect(cx - 2, groundY - 14 + breathe, 4, 3);

    // 4. Silky Verlet crimson scarf draping & flowing gracefully down-left into the breeze!
    this.scarf.render(ctx, app.scarf, app.scarfShadow, 2);

    // 5. Head seen from behind (slender neck -> sculpted cranium -> topknot or Kabuto!)
    const headY = torsoY - 9;
    ctx.fillStyle = app.skinShadow;
    ctx.fillRect(cx - 2, torsoY - 2, 4, 3);
    ctx.fillStyle = '#b8b2a6';
    ctx.fillRect(cx - 4, torsoY - 1, 8, 2); // Subtle kimono collar peek

    if (hasHelmet) {
      this.ribbon.render(ctx, app.haoriTrim, PALETTE.goldDark, 1);
      ctx.fillStyle = app.armor;
      ctx.fillRect(cx - 6, headY, 12, 7);
      ctx.fillRect(cx - 5, headY - 2, 10, 3);
      ctx.fillStyle = app.armorHighlight;
      ctx.fillRect(cx - 5, headY - 1, 4, 2);
      // Fanning shikoro neck plates
      ctx.fillStyle = app.armor;
      ctx.fillRect(cx - 8, headY + 5, 16, 4);
      ctx.fillStyle = app.armorHighlight;
      ctx.fillRect(cx - 7, headY + 6, 14, 1);
      ctx.fillStyle = PALETTE.voidInk;
      ctx.fillRect(cx - 8, headY + 8, 16, 1);
      // Crescent gold maedate horns rising subtly behind crown
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(cx - 5, headY - 6, 2, 5);
      ctx.fillRect(cx + 3, headY - 6, 2, 5);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(cx - 6, headY - 7, 2, 2);
      ctx.fillRect(cx + 4, headY - 7, 2, 2);
    } else {
      // Sculpted rounded samurai head from behind
      ctx.fillStyle = app.hairColor;
      ctx.fillRect(cx - 4, headY - 1, 8, 2);
      ctx.fillRect(cx - 5, headY + 1, 10, 6);
      ctx.fillRect(cx - 4, headY + 7, 8, 2);
      // Soft indigo lunar rim on left temple
      ctx.fillStyle = '#384566';
      ctx.fillRect(cx - 5, headY + 1, 2, 5);
      ctx.fillRect(cx - 4, headY - 1, 3, 1);
      // Chonmage topknot & crimson cord tie
      ctx.fillStyle = app.hairColor;
      ctx.fillRect(cx - 2, headY - 5, 4, 4);
      ctx.fillStyle = PALETTE.crimsonGlow;
      ctx.fillRect(cx - 2, headY - 2, 4, 1);
      // Loose wind-whipped hair strands fluttering slightly left!
      const strandShift = Math.round(Math.sin(this.time * 5.5) + this.gustStrength * 2);
      ctx.fillStyle = app.hairColor;
      ctx.fillRect(cx - 6 - strandShift, headY + 3, 2, 1);
      ctx.fillRect(cx - 7 - strandShift, headY + 5, 2, 1);
    }
  }

  private renderGrass(ctx: CanvasRenderingContext2D, behind: boolean): void {
    const bendBase = -1.5 - this.gustStrength * 4.5;
    for (let i = 0; i < this.grass.length; i++) {
      if ((i % 2 === 0) !== behind) continue;
      const g = this.grass[i];
      const sway = bendBase + Math.sin(this.time * 2.8 + g.phase) * 1.8;
      ctx.fillStyle = g.dark ? '#111a1d' : '#24373b';
      for (let s = 0; s < g.h; s++) {
        const t = s / g.h;
        const gx = Math.round(g.x + sway * t * t);
        const gy = g.y - s;
        ctx.fillRect(gx, gy, 1, 1);
      }
      if (!g.dark && g.h >= 9) {
        ctx.fillStyle = '#536f78';
        ctx.fillRect(Math.round(g.x + sway), g.y - g.h, 1, 1);
      }
    }
  }

  private renderFireflies(ctx: CanvasRenderingContext2D): void {
    for (const f of this.fireflies) {
      const fx = Math.round(f.baseX + Math.sin(this.time * f.speed + f.phase) * f.radius);
      const fy = Math.round(f.baseY + Math.cos(this.time * f.speed * 0.8 + f.phase) * (f.radius * 0.55));
      const pulse = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(this.time * 3.1 + f.phase * 2), 2);

      ctx.save();
      ctx.globalAlpha = pulse * 0.32;
      ctx.fillStyle = PALETTE.flameYellow;
      ctx.fillRect(fx - 1, fy - 1, 3, 3);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = PALETTE.sparkWhite;
      ctx.fillRect(fx, fy, 1, 1);
      ctx.restore();
    }
  }

  private renderPetals(ctx: CanvasRenderingContext2D, targetLayer: 0 | 1 | 2): void {
    for (const p of this.petals) {
      if (p.layer !== targetLayer) continue;
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      ctx.fillStyle = p.color;
      if (p.size >= 2) {
        ctx.fillRect(px, py, 2, 1);
        ctx.fillRect(px + (Math.sin(p.phase) > 0 ? 1 : -1), py + 1, 1, 1);
      } else {
        ctx.fillRect(px, py, 1, 1);
      }
    }
  }

  private drawPixelCircle(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    color: string
  ): void {
    ctx.fillStyle = color;
    const ir = Math.round(r);
    for (let y = -ir; y <= ir; y++) {
      const span = Math.floor(Math.sqrt(ir * ir - y * y));
      ctx.fillRect(Math.round(cx - span), Math.round(cy + y), span * 2 + 1, 1);
    }
  }
}
