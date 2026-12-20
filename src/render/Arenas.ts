import { ArenaId, FLOOR_Y, INTERNAL_HEIGHT, INTERNAL_WIDTH } from '../types';
import { PALETTE } from './Palette';

interface WeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

interface BambooStalk {
  x: number;
  layer: 0 | 1 | 2;
  width: number;
  phase: number;
  tilt: number;
}

export class ArenaRenderer {
  public arenaId: ArenaId = 'bamboo_sunset';
  public windX = -18;
  public time = 0;
  public lightningFlash = 0;

  private weather: WeatherParticle[] = [];
  private bambooStalks: BambooStalk[] = [];
  private lightningTimer = 4.5;

  constructor() {
    this.initBamboo();
    this.setArena('bamboo_sunset');
  }

  private initBamboo(): void {
    this.bambooStalks = [];
    for (let i = 0; i < 42; i++) {
      const layer = (i % 3) as 0 | 1 | 2;
      this.bambooStalks.push({
        x: (i * 19 + (i * 37) % 13) % (INTERNAL_WIDTH + 30) - 15,
        layer,
        width: layer === 0 ? 2 : layer === 1 ? 4 : 7,
        phase: i * 0.7,
        tilt: ((i % 5) - 2) * 1.4,
      });
    }
  }

  public setArena(id: ArenaId): void {
    this.arenaId = id;
    this.weather = [];
    this.lightningFlash = 0;

    if (id === 'bamboo_sunset') {
      this.windX = -22;
      for (let i = 0; i < 28; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: -18 - Math.random() * 18,
          vy: 14 + Math.random() * 16,
          size: Math.random() < 0.5 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.5 ? '#2c543d' : '#7a3b2a',
        });
      }
    } else if (id === 'moonlit_bridge') {
      this.windX = -26;
      for (let i = 0; i < 36; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: -20 - Math.random() * 20,
          vy: 10 + Math.random() * 14,
          size: 2,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.55 ? PALETTE.sakuraPink : PALETTE.sakuraLight,
        });
      }
    } else if (id === 'snowy_torii') {
      this.windX = -32;
      for (let i = 0; i < 70; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: -24 - Math.random() * 26,
          vy: 20 + Math.random() * 28,
          size: Math.random() < 0.3 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.7 ? PALETTE.snowWhite : PALETTE.snowMid,
        });
      }
    } else if (id === 'burning_dojo') {
      this.windX = 14;
      for (let i = 0; i < 55; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * INTERNAL_HEIGHT,
          vx: 8 + Math.random() * 22,
          vy: -(24 + Math.random() * 38),
          size: Math.random() < 0.35 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.5 ? PALETTE.flameYellow : PALETTE.emberOrange,
        });
      }
    } else if (id === 'crimson_pagoda') {
      this.windX = -48;
      for (let i = 0; i < 110; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * INTERNAL_HEIGHT,
          vx: -65 - Math.random() * 25,
          vy: 230 + Math.random() * 80,
          size: 1,
          phase: Math.random() * 6,
          color: 'rgba(195, 214, 238, 0.55)',
        });
      }
    }
  }

  public update(dt: number): void {
    this.time += dt;

    if (this.arenaId === 'crimson_pagoda') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningFlash = 1.0;
        this.lightningTimer = 3.6 + Math.random() * 5.4;
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      }
    }

    for (const p of this.weather) {
      p.phase += dt * 3.2;
      const sway = this.arenaId === 'crimson_pagoda' ? 0 : Math.sin(p.phase) * 10;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;

      if (p.x < -10) p.x = INTERNAL_WIDTH + 10;
      if (p.x > INTERNAL_WIDTH + 10) p.x = -10;
      if (p.y > INTERNAL_HEIGHT + 8) {
        p.y = -8;
        p.x = Math.random() * INTERNAL_WIDTH;
      }
      if (p.y < -12) {
        p.y = INTERNAL_HEIGHT + 6;
        p.x = Math.random() * INTERNAL_WIDTH;
      }
    }
  }

  public renderBackground(ctx: CanvasRenderingContext2D, camX: number): void {
    switch (this.arenaId) {
      case 'bamboo_sunset':
        this.drawBambooSunsetBg(ctx, camX);
        break;
      case 'moonlit_bridge':
        this.drawMoonlitBridgeBg(ctx, camX);
        break;
      case 'snowy_torii':
        this.drawSnowyToriiBg(ctx, camX);
        break;
      case 'burning_dojo':
        this.drawBurningDojoBg(ctx, camX);
        break;
      case 'crimson_pagoda':
        this.drawCrimsonPagodaBg(ctx, camX);
        break;
    }
  }

  public renderForeground(ctx: CanvasRenderingContext2D, camX: number): void {
    // Weather particles
    for (const p of this.weather) {
      ctx.fillStyle = p.color;
      if (this.arenaId === 'crimson_pagoda') {
        // Slanted rain streaks
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        ctx.fillRect(px, py, 1, 4);
        ctx.fillRect(px - 1, py + 4, 1, 4);
      } else if (this.arenaId === 'moonlit_bridge' || this.arenaId === 'bamboo_sunset') {
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        ctx.fillRect(px, py, p.size, 1);
        ctx.fillRect(px + 1, py + 1, 1, 1);
      } else {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }

    // Foreground parallax silhouettes for depth
    if (this.arenaId === 'bamboo_sunset') {
      const px = -camX * 0.35;
      for (const s of this.bambooStalks) {
        if (s.layer !== 2) continue;
        const bx = Math.round(s.x + px);
        if (bx < 45 || bx > INTERNAL_WIDTH - 45) {
          this.drawBambooStalk(ctx, bx, s.width, '#0b1210', '#13201a', s.phase, s.tilt);
        }
      }
    } else if (this.arenaId === 'burning_dojo') {
      // Warm firelight flicker overlay
      const flicker = 0.08 + Math.sin(this.time * 13) * 0.03 + Math.cos(this.time * 23) * 0.02;
      ctx.fillStyle = `rgba(235, 92, 32, ${flicker.toFixed(3)})`;
      ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    } else if (this.arenaId === 'crimson_pagoda' && this.lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(232, 240, 255, ${(this.lightningFlash * 0.42).toFixed(3)})`;
      ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    }

    // Subtle cinematic top/bottom vignette bars
    ctx.fillStyle = 'rgba(8, 7, 12, 0.32)';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, 12);
    ctx.fillRect(0, INTERNAL_HEIGHT - 12, INTERNAL_WIDTH, 12);
  }

  // ==================== ARENA 1: BAMBOO GROVE AT SUNSET ====================
  private drawBambooSunsetBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Sunset banded pixel sky
    const bands = ['#1b1121', '#38162a', '#6b1f2e', '#9c2d30', '#c74c34', '#e07a3e', '#eda85a'];
    const bandH = Math.ceil(FLOOR_Y / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandH, INTERNAL_WIDTH, bandH + 1);
      // Dither seam between bands
      if (i > 0) {
        ctx.fillStyle = bands[i - 1];
        for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
          ctx.fillRect(x, i * bandH, 1, 1);
        }
      }
    }

    // Giant crimson-gold setting sun
    const sunX = Math.round(240 - camX * 0.05);
    const sunY = 128;
    this.drawPixelCircle(ctx, sunX, sunY, 44, '#f2c16b');
    this.drawPixelCircle(ctx, sunX, sunY, 37, '#f8e2a2');

    // Diagonal sun rays
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 150, 0.07)';
    for (let r = 0; r < 4; r++) {
      const rx = 80 + r * 95 - camX * 0.08;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 28, 0);
      ctx.lineTo(rx - 36, FLOOR_Y);
      ctx.lineTo(rx - 64, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Distant mountain ridge silhouette
    ctx.fillStyle = '#2b1521';
    for (let x = 0; x < INTERNAL_WIDTH; x += 4) {
      const mh = 26 + Math.sin((x + camX * 0.08) * 0.018) * 14 + Math.cos(x * 0.045) * 6;
      ctx.fillRect(x, Math.round(FLOOR_Y - mh), 4, Math.round(mh));
    }

    // Far bamboo parallax layer
    for (const s of this.bambooStalks) {
      if (s.layer !== 0) continue;
      this.drawBambooStalk(ctx, Math.round(s.x - camX * 0.12), s.width, '#2c1c21', '#422828', s.phase, s.tilt);
    }

    // Mid bamboo parallax layer
    for (const s of this.bambooStalks) {
      if (s.layer !== 1) continue;
      this.drawBambooStalk(ctx, Math.round(s.x - camX * 0.22), s.width, '#162821', '#274736', s.phase, s.tilt);
    }

    // Bamboo canopy leaf silhouettes at top edge
    ctx.fillStyle = '#0d1a14';
    for (let x = 0; x < INTERNAL_WIDTH; x += 18) {
      const sway = Math.round(Math.sin(this.time * 1.6 + x * 0.1) * 2);
      ctx.fillRect(x + sway, 0, 12, 8 + (x % 9));
      ctx.fillRect(x + 4 + sway, 8 + (x % 9), 5, 5);
    }

    // Mist above floor
    ctx.fillStyle = 'rgba(240, 156, 77, 0.14)';
    ctx.fillRect(0, FLOOR_Y - 18, INTERNAL_WIDTH, 18);

    // Earth & stone dueling path
    ctx.fillStyle = '#241b1c';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#382a27';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 4);
    ctx.fillStyle = '#523b32';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);

    // Fallen leaves & pebbles on path
    for (let x = 8; x < INTERNAL_WIDTH; x += 17) {
      ctx.fillStyle = x % 3 === 0 ? '#181113' : '#4a332a';
      ctx.fillRect(x, FLOOR_Y + 6 + (x % 14), 5, 2);
    }
  }

  private drawBambooStalk(
    ctx: CanvasRenderingContext2D,
    baseX: number,
    width: number,
    darkCol: string,
    lightCol: string,
    phase: number,
    tilt: number
  ): void {
    const sway = Math.sin(this.time * 1.4 + phase) * 3.5;
    const segs = 9;
    const segH = Math.ceil(FLOOR_Y / segs);
    for (let i = 0; i < segs; i++) {
      const t = 1 - i / segs;
      const sx = Math.round(baseX + (sway + tilt) * t * t);
      const sy = i * segH;
      ctx.fillStyle = darkCol;
      ctx.fillRect(sx, sy, width, segH);
      if (width >= 4) {
        ctx.fillStyle = lightCol;
        ctx.fillRect(sx + width - 2, sy, 1, segH);
      }
      // Bamboo node ring
      ctx.fillStyle = lightCol;
      ctx.fillRect(sx - 1, sy, width + 2, 1);
    }
  }

  // ==================== ARENA 2: MOONLIT BRIDGE (SAKURA) ====================
  private drawMoonlitBridgeBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Deep indigo night sky
    const sky = ['#090b18', '#0e1326', '#161e38', '#202b4c', '#2b395e'];
    const bh = Math.ceil(160 / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, INTERNAL_WIDTH, bh + 1);
    }

    // Crisp stars
    ctx.fillStyle = PALETTE.moonSilver;
    for (let i = 0; i < 36; i++) {
      const sx = (i * 73 + 19) % INTERNAL_WIDTH;
      const sy = (i * 41 + 11) % 120;
      const twinkle = Math.sin(this.time * 2.5 + i) > 0.3;
      if (twinkle) ctx.fillRect(sx, sy, 1, 1);
    }

    // Full luminous moon
    const moonX = Math.round(320 - camX * 0.04);
    const moonY = 66;
    this.drawPixelCircle(ctx, moonX, moonY, 31, 'rgba(216, 224, 236, 0.14)');
    this.drawPixelCircle(ctx, moonX, moonY, 24, PALETTE.moonSilver);
    this.drawPixelCircle(ctx, moonX - 2, moonY - 2, 20, PALETTE.warmIvory);

    // Distant pine silhouettes across river
    ctx.fillStyle = '#0d1324';
    for (let x = 0; x < INTERNAL_WIDTH; x += 6) {
      const h = 22 + Math.sin(x * 0.03 + 1) * 10 + (x % 12 === 0 ? 7 : 0);
      ctx.fillRect(x, Math.round(166 - h), 6, Math.round(h));
    }

    // Lake / river water with shimmering moon reflection
    ctx.fillStyle = '#0c1224';
    ctx.fillRect(0, 166, INTERNAL_WIDTH, 58);
    for (let y = 170; y < 220; y += 3) {
      const ripple = Math.sin(this.time * 3 + y * 0.5) * 6;
      const rw = Math.max(8, 36 - (y - 166) * 0.45);
      ctx.fillStyle = y % 6 === 0 ? PALETTE.moonSilver : '#4f6185';
      ctx.fillRect(Math.round(moonX - rw / 2 + ripple), y, Math.round(rw), 1);
    }

    // Sakura branches overhanging left & right
    this.drawSakuraBranch(ctx, Math.round(-camX * 0.18), 32, 1);
    this.drawSakuraBranch(ctx, Math.round(INTERNAL_WIDTH - camX * 0.18), 44, -1);

    // Traditional vermilion bridge railing behind duelists
    const railY = FLOOR_Y - 22;
    ctx.fillStyle = '#471019';
    ctx.fillRect(0, railY, INTERNAL_WIDTH, 3);
    ctx.fillStyle = '#7c1a27';
    ctx.fillRect(0, railY, INTERNAL_WIDTH, 1);
    ctx.fillStyle = '#2e0d15';
    ctx.fillRect(0, railY + 9, INTERNAL_WIDTH, 2);

    // Bridge posts with gold giboshi finials
    for (let px = 28; px < INTERNAL_WIDTH; px += 74) {
      const x = Math.round(px - camX * 0.12);
      ctx.fillStyle = '#5c1420';
      ctx.fillRect(x - 3, railY - 5, 6, 28);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(x - 3, railY - 7, 6, 3);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(x - 1, railY - 9, 2, 2);
    }

    // Wooden bridge deck planks
    ctx.fillStyle = '#1b161c';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#2d242e';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 4);
    ctx.fillStyle = '#4a3d4c';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);
    for (let x = 0; x < INTERNAL_WIDTH; x += 24) {
      ctx.fillStyle = '#110d12';
      ctx.fillRect(x, FLOOR_Y, 1, 14);
    }
  }

  private drawSakuraBranch(ctx: CanvasRenderingContext2D, originX: number, originY: number, dir: 1 | -1): void {
    ctx.fillStyle = '#140e16';
    ctx.fillRect(dir > 0 ? originX : originX - 88, originY, 88, 3);
    for (let i = 0; i < 9; i++) {
      const bx = originX + dir * (12 + i * 11);
      const by = originY + Math.sin(i * 1.4) * 9;
      this.drawPixelCircle(ctx, bx, by, 7 + (i % 3), '#4a2338');
      this.drawPixelCircle(ctx, bx + 1, by - 1, 5, PALETTE.sakuraPink);
      this.drawPixelCircle(ctx, bx + 2, by - 2, 2, PALETTE.sakuraLight);
    }
  }

  // ==================== ARENA 3: SNOWY SHRINE (TORII) ====================
  private drawSnowyToriiBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Pale wintry silver-blue sky
    const sky = ['#1d273b', '#2b3952', '#425470', '#637894', '#8ea3bd'];
    const bh = Math.ceil(FLOOR_Y / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, INTERNAL_WIDTH, bh + 1);
    }

    // Snowy pine forest silhouettes
    ctx.fillStyle = '#27354a';
    for (let x = 0; x < INTERNAL_WIDTH; x += 14) {
      const h = 38 + ((x * 17) % 34);
      const px = Math.round(x - camX * 0.08);
      ctx.fillRect(px, FLOOR_Y - h, 4, h);
      for (let tier = 0; tier < 4; tier++) {
        const w = 10 + tier * 4;
        ctx.fillStyle = '#27354a';
        ctx.fillRect(px - Math.floor(w / 2) + 2, FLOOR_Y - h + tier * 8, w, 6);
        ctx.fillStyle = PALETTE.snowMid;
        ctx.fillRect(px - Math.floor(w / 2) + 2, FLOOR_Y - h + tier * 8, w, 2);
      }
    }

    // Iconic Giant Vermilion Torii Gate centered behind duelists!
    const tx = Math.round(240 - camX * 0.14);
    // Pillars
    ctx.fillStyle = PALETTE.toriiRed;
    ctx.fillRect(tx - 54, 72, 12, FLOOR_Y - 72);
    ctx.fillRect(tx + 42, 72, 12, FLOOR_Y - 72);
    ctx.fillStyle = PALETTE.toriiBright;
    ctx.fillRect(tx - 52, 72, 4, FLOOR_Y - 72);
    ctx.fillRect(tx + 44, 72, 4, FLOOR_Y - 72);
    // Pillar stone bases
    ctx.fillStyle = '#1c2029';
    ctx.fillRect(tx - 57, FLOOR_Y - 12, 18, 12);
    ctx.fillRect(tx + 39, FLOOR_Y - 12, 18, 12);
    // Crossbeams (Kasagi & Nuki)
    ctx.fillStyle = PALETTE.toriiRed;
    ctx.fillRect(tx - 78, 66, 156, 10);
    ctx.fillRect(tx - 68, 92, 136, 8);
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(tx - 82, 62, 164, 5);
    // Snow piled on Torii top
    ctx.fillStyle = PALETTE.snowWhite;
    ctx.fillRect(tx - 80, 59, 160, 4);
    ctx.fillRect(tx - 66, 90, 132, 2);
    // Center plaque
    ctx.fillStyle = '#14151c';
    ctx.fillRect(tx - 6, 74, 12, 20);
    ctx.fillStyle = PALETTE.goldMid;
    ctx.fillRect(tx - 2, 78, 4, 12);

    // Stone lanterns (Toro) on left & right
    for (const lx of [84, 396]) {
      const sx = Math.round(lx - camX * 0.16);
      ctx.fillStyle = '#424e61';
      ctx.fillRect(sx - 4, FLOOR_Y - 26, 8, 26);
      ctx.fillRect(sx - 7, FLOOR_Y - 36, 14, 10);
      ctx.fillStyle = PALETTE.flameYellow;
      ctx.fillRect(sx - 2, FLOOR_Y - 33, 4, 5);
      ctx.fillStyle = PALETTE.snowWhite;
      ctx.fillRect(sx - 8, FLOOR_Y - 38, 16, 3);
    }

    // Pure white snow ground (crimson blood pops starkly here!)
    ctx.fillStyle = PALETTE.snowShadow;
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = PALETTE.snowMid;
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 14);
    ctx.fillStyle = PALETTE.snowWhite;
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
  }

  // ==================== ARENA 4: BURNING DOJO ====================
  private drawBurningDojoBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Smoky ember-lit interior
    ctx.fillStyle = '#14090a';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, FLOOR_Y);
    ctx.fillStyle = '#290d0d';
    ctx.fillRect(0, 55, INTERNAL_WIDTH, FLOOR_Y - 55);

    // Shoji paper sliding doors backlit by roaring flames!
    const flicker = Math.sin(this.time * 12) * 8;
    for (let i = 0; i < 6; i++) {
      const dx = Math.round(24 + i * 74 - camX * 0.1);
      // Burning orange glow through shoji
      ctx.fillStyle = i % 2 === 0 ? '#7a1f14' : '#9c2d16';
      ctx.fillRect(dx, 68, 62, FLOOR_Y - 76);
      ctx.fillStyle = '#d45824';
      ctx.fillRect(dx + 4, 118 + Math.round(flicker * 0.5), 54, FLOOR_Y - 126);
      ctx.fillStyle = '#f2a138';
      ctx.fillRect(dx + 10, 158 + Math.round(flicker), 42, FLOOR_Y - 166);

      // Wooden shoji lattice
      ctx.fillStyle = '#1c0f0e';
      ctx.fillRect(dx, 68, 62, 4);
      ctx.fillRect(dx, 68, 3, FLOOR_Y - 76);
      ctx.fillRect(dx + 59, 68, 3, FLOOR_Y - 76);
      for (let ly = 92; ly < FLOOR_Y - 10; ly += 22) {
        ctx.fillRect(dx, ly, 62, 2);
      }
      ctx.fillRect(dx + 30, 68, 2, FLOOR_Y - 76);
    }

    // Broken & sagging charred roof beams
    ctx.fillStyle = '#120a0a';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, 42);
    ctx.save();
    ctx.translate(150, 38);
    ctx.rotate(0.18);
    ctx.fillStyle = '#1f110f';
    ctx.fillRect(-70, 0, 160, 10);
    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(45, 7, 36, 3);
    ctx.restore();

    // Animated flame tongues along back wall
    for (let x = 6; x < INTERNAL_WIDTH; x += 16) {
      const fh = 18 + Math.sin(this.time * 9 + x * 0.25) * 10 + Math.cos(this.time * 15 + x) * 5;
      ctx.fillStyle = '#b82518';
      ctx.fillRect(x, Math.round(FLOOR_Y - fh), 10, Math.round(fh));
      ctx.fillStyle = PALETTE.flameYellow;
      ctx.fillRect(x + 2, Math.round(FLOOR_Y - fh * 0.6), 6, Math.round(fh * 0.6));
    }

    // Scorched tatami & hardwood dojo floor
    ctx.fillStyle = '#1c120f';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#3b241c';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
    ctx.fillStyle = '#633c29';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);
  }

  // ==================== ARENA 5: CRIMSON PAGODA ROOF (STORM) ====================
  private drawCrimsonPagodaBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Stormy thundercloud sky
    const flash = this.lightningFlash > 0.25;
    ctx.fillStyle = flash ? '#384666' : '#0b0c17';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, FLOOR_Y);
    ctx.fillStyle = flash ? '#54668c' : '#14172b';
    ctx.fillRect(0, 54, INTERNAL_WIDTH, 110);

    // Jagged lightning bolt during flash
    if (this.lightningFlash > 0.45) {
      ctx.fillStyle = PALETTE.sparkWhite;
      let lx = 310;
      for (let ly = 0; ly < 165; ly += 12) {
        const nextX = lx + ((ly % 24 === 0 ? 1 : -1) * 14);
        ctx.fillRect(lx, ly, 2, 12);
        ctx.fillRect(Math.min(lx, nextX), ly + 11, Math.abs(nextX - lx) + 2, 2);
        lx = nextX;
      }
    }

    // Distant silhouette of Crimson Pagoda tiers below/behind
    const px = Math.round(240 - camX * 0.08);
    for (let tier = 0; tier < 3; tier++) {
      const ty = 128 + tier * 32;
      const tw = 96 + tier * 36;
      ctx.fillStyle = flash ? '#221824' : '#120d17';
      ctx.fillRect(px - Math.floor(tw / 2), ty, tw, 12);
      // Curved eaves tips
      ctx.fillRect(px - Math.floor(tw / 2) - 8, ty - 4, 12, 5);
      ctx.fillRect(px + Math.floor(tw / 2) - 4, ty - 4, 12, 5);
      // Glowing crimson lantern windows
      ctx.fillStyle = '#991522';
      ctx.fillRect(px - 18, ty + 12, 6, 12);
      ctx.fillRect(px + 12, ty + 12, 6, 12);
    }

    // Spire finial
    ctx.fillStyle = '#1b1524';
    ctx.fillRect(px - 2, 82, 4, 48);

    // Pagoda tiled roof deck (arena floor)
    ctx.fillStyle = '#12131f';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#25283d';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
    // Wet silver rain sheen on roof tiles
    ctx.fillStyle = flash ? PALETTE.moonSilver : '#485270';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);

    // Curved kawara roof tile ribs
    for (let x = 0; x < INTERNAL_WIDTH; x += 14) {
      ctx.fillStyle = '#0b0c14';
      ctx.fillRect(x, FLOOR_Y + 2, 2, 18);
      ctx.fillStyle = '#343a54';
      ctx.fillRect(x + 2, FLOOR_Y + 3, 2, 14);
    }

    // Crimson eaves trim below roof edge
    ctx.fillStyle = '#5c101b';
    ctx.fillRect(0, FLOOR_Y + 20, INTERNAL_WIDTH, 5);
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
