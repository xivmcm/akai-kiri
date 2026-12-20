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
  layer: 0 | 1;
}

interface RainSplash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface SmokePlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

interface BambooStalk {
  x: number;
  layer: 0 | 1 | 2;
  width: number;
  phase: number;
  tilt: number;
  hasLeaves: boolean;
}

export class ArenaRenderer {
  public arenaId: ArenaId = 'bamboo_sunset';
  public windX = -18;
  public time = 0;
  public lightningFlash = 0;
  public onLightningStrike: (() => void) | null = null;

  private weather: WeatherParticle[] = [];
  private rainSplashes: RainSplash[] = [];
  private smokePlumes: SmokePlume[] = [];
  private bambooStalks: BambooStalk[] = [];
  private lightningTimer = 4.2;
  private lightningX = 310;

  constructor() {
    this.initBamboo();
    this.setArena('bamboo_sunset');
  }

  private initBamboo(): void {
    this.bambooStalks = [];
    for (let i = 0; i < 44; i++) {
      const layer = (i % 3) as 0 | 1 | 2;
      this.bambooStalks.push({
        x: ((i * 19 + ((i * 37) % 13)) % (INTERNAL_WIDTH + 36)) - 18,
        layer,
        width: layer === 0 ? 2 : layer === 1 ? 4 : 7,
        phase: i * 0.7,
        tilt: ((i % 5) - 2) * 1.4,
        hasLeaves: i % 2 === 0,
      });
    }
  }

  public setArena(id: ArenaId): void {
    this.arenaId = id;
    this.weather = [];
    this.rainSplashes = [];
    this.smokePlumes = [];
    this.lightningFlash = 0;

    if (id === 'bamboo_sunset') {
      this.windX = -22;
      // Falling bamboo leaves + sunlit golden pollen motes
      for (let i = 0; i < 38; i++) {
        const isPollen = i < 14;
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: isPollen ? -8 - Math.random() * 10 : -18 - Math.random() * 20,
          vy: isPollen ? -4 + Math.random() * 8 : 13 + Math.random() * 16,
          size: isPollen ? 1 : Math.random() < 0.55 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: isPollen
            ? '#f8e2a2'
            : Math.random() < 0.55
              ? '#2f5e42'
              : '#8c422c',
          layer: isPollen ? 0 : 1,
        });
      }
    } else if (id === 'moonlit_bridge') {
      this.windX = -26;
      for (let i = 0; i < 44; i++) {
        const near = i % 3 === 0;
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: -(near ? 26 : 16) - Math.random() * 18,
          vy: (near ? 14 : 9) + Math.random() * 12,
          size: near ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: Math.random() < 0.55 ? PALETTE.sakuraPink : PALETTE.sakuraLight,
          layer: near ? 1 : 0,
        });
      }
    } else if (id === 'snowy_torii') {
      this.windX = -34;
      for (let i = 0; i < 90; i++) {
        const near = i % 4 === 0;
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * FLOOR_Y,
          vx: -(near ? 42 : 20) - Math.random() * 26,
          vy: (near ? 34 : 18) + Math.random() * 22,
          size: near ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color: near ? PALETTE.snowWhite : PALETTE.snowMid,
          layer: near ? 1 : 0,
        });
      }
    } else if (id === 'burning_dojo') {
      this.windX = 16;
      for (let i = 0; i < 68; i++) {
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * INTERNAL_HEIGHT,
          vx: 8 + Math.random() * 24,
          vy: -(22 + Math.random() * 44),
          size: Math.random() < 0.32 ? 2 : 1,
          phase: Math.random() * Math.PI * 2,
          color:
            Math.random() < 0.45
              ? PALETTE.flameYellow
              : Math.random() < 0.8
                ? PALETTE.emberOrange
                : PALETTE.sparkWhite,
          layer: Math.random() < 0.4 ? 1 : 0,
        });
      }
      for (let i = 0; i < 16; i++) {
        this.smokePlumes.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: FLOOR_Y - 12 - Math.random() * 140,
          vx: 6 + Math.random() * 10,
          vy: -(10 + Math.random() * 16),
          r: 8 + Math.random() * 12,
          life: Math.random() * 4,
          maxLife: 4.5,
        });
      }
    } else if (id === 'crimson_pagoda') {
      this.windX = -52;
      for (let i = 0; i < 130; i++) {
        const near = i % 3 === 0;
        this.weather.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: Math.random() * INTERNAL_HEIGHT,
          vx: -(near ? 82 : 56) - Math.random() * 20,
          vy: (near ? 270 : 205) + Math.random() * 75,
          size: 1,
          phase: Math.random() * 6,
          color: near ? 'rgba(218, 232, 250, 0.65)' : 'rgba(155, 178, 212, 0.38)',
          layer: near ? 1 : 0,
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
        this.lightningX = 95 + Math.random() * 290;
        this.lightningTimer = 4.0 + Math.random() * 5.8;
        this.onLightningStrike?.();
      }
      if (this.lightningFlash > 0) {
        this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.4);
      }

      // Update raindrop splashes on wet pagoda roof tiles
      for (let i = this.rainSplashes.length - 1; i >= 0; i--) {
        this.rainSplashes[i].life -= dt;
        if (this.rainSplashes[i].life <= 0) this.rainSplashes.splice(i, 1);
      }
      if (this.rainSplashes.length < 18 && Math.random() < 0.55) {
        this.rainSplashes.push({
          x: Math.random() * INTERNAL_WIDTH,
          y: FLOOR_Y + Math.floor(Math.random() * 4),
          life: 0.16,
          maxLife: 0.16,
        });
      }
    }

    if (this.arenaId === 'burning_dojo') {
      for (const s of this.smokePlumes) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life += dt;
        if (s.y < -20 || s.life > s.maxLife) {
          s.x = Math.random() * INTERNAL_WIDTH;
          s.y = FLOOR_Y - 14;
          s.life = 0;
        }
      }
    }

    for (const p of this.weather) {
      p.phase += dt * 3.2;
      const sway = this.arenaId === 'crimson_pagoda' ? 0 : Math.sin(p.phase) * 11;
      p.x += (p.vx + sway) * dt;
      p.y += p.vy * dt;

      if (p.x < -12) p.x = INTERNAL_WIDTH + 12;
      if (p.x > INTERNAL_WIDTH + 12) p.x = -12;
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
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const len = p.layer === 1 ? 5 : 3;
        ctx.fillRect(px, py, 1, len);
        ctx.fillRect(px - 1, py + len, 1, len);
      } else if (this.arenaId === 'moonlit_bridge' || (this.arenaId === 'bamboo_sunset' && p.layer === 1)) {
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        ctx.fillRect(px, py, p.size, 1);
        ctx.fillRect(px + 1, py + 1, 1, 1);
      } else {
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
    }

    // Raindrop splashes bouncing on Pagoda tiles
    if (this.arenaId === 'crimson_pagoda') {
      for (const sp of this.rainSplashes) {
        const t = 1 - sp.life / sp.maxLife;
        const spread = Math.round(1 + t * 3);
        ctx.fillStyle = this.lightningFlash > 0.3 ? PALETTE.sparkWhite : 'rgba(186, 208, 238, 0.55)';
        ctx.fillRect(Math.round(sp.x - spread), Math.round(sp.y - (1 - t) * 2), 1, 1);
        ctx.fillRect(Math.round(sp.x + spread), Math.round(sp.y - (1 - t) * 2), 1, 1);
      }
    }

    // Foreground parallax framing & atmospheric lighting grade
    if (this.arenaId === 'bamboo_sunset') {
      const px = -camX * 0.36;
      for (const s of this.bambooStalks) {
        if (s.layer !== 2) continue;
        const bx = Math.round(s.x + px);
        if (bx < 42 || bx > INTERNAL_WIDTH - 42) {
          this.drawBambooStalk(ctx, bx, s.width, '#0a110f', '#14241c', s.phase, s.tilt, true);
        }
      }
      // Warm sunset golden haze band near bottom
      ctx.fillStyle = 'rgba(245, 168, 86, 0.06)';
      ctx.fillRect(0, FLOOR_Y - 26, INTERNAL_WIDTH, 26);
    } else if (this.arenaId === 'snowy_torii') {
      // Wind-swept drifting ground snow mist
      const mistShift = Math.round((this.time * 48) % 96);
      ctx.fillStyle = 'rgba(230, 240, 252, 0.12)';
      for (let x = -96; x < INTERNAL_WIDTH + 96; x += 96) {
        ctx.fillRect(x - mistShift, FLOOR_Y - 6, 52, 4);
        ctx.fillRect(x + 28 - mistShift, FLOOR_Y - 12, 34, 3);
      }
    } else if (this.arenaId === 'burning_dojo') {
      // Subtle pulsing hearth warm color wash (preserves crisp fighter contrast!)
      const flicker = 0.055 + Math.sin(this.time * 13) * 0.02 + Math.cos(this.time * 21) * 0.015;
      ctx.fillStyle = `rgba(235, 86, 28, ${flicker.toFixed(3)})`;
      ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    } else if (this.arenaId === 'crimson_pagoda' && this.lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(220, 234, 255, ${(this.lightningFlash * 0.36).toFixed(3)})`;
      ctx.fillRect(0, 0, INTERNAL_WIDTH, INTERNAL_HEIGHT);
    }

    // Subtle cinematic edge vignette
    ctx.fillStyle = 'rgba(8, 7, 12, 0.34)';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, 11);
    ctx.fillRect(0, INTERNAL_HEIGHT - 11, INTERNAL_WIDTH, 11);
  }

  // ==================== ARENA 1: BAMBOO GROVE AT SUNSET ====================
  private drawBambooSunsetBg(ctx: CanvasRenderingContext2D, camX: number): void {
    const bands = ['#160d1d', '#331326', '#631c2b', '#962b2f', '#c44a32', '#de783c', '#eba659'];
    const bandH = Math.ceil(FLOOR_Y / bands.length);
    for (let i = 0; i < bands.length; i++) {
      ctx.fillStyle = bands[i];
      ctx.fillRect(0, i * bandH, INTERNAL_WIDTH, bandH + 1);
      if (i > 0) {
        ctx.fillStyle = bands[i - 1];
        for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
          ctx.fillRect(x, i * bandH, 1, 1);
        }
        for (let x = 1; x < INTERNAL_WIDTH; x += 4) {
          ctx.fillRect(x, i * bandH + 1, 1, 1);
        }
      }
    }

    // Giant crimson-gold setting sun with soft atmospheric corona
    const sunX = Math.round(240 - camX * 0.05);
    const sunY = 128;
    this.drawPixelCircle(ctx, sunX, sunY, 56, 'rgba(248, 210, 120, 0.14)');
    this.drawPixelCircle(ctx, sunX, sunY, 44, '#f2be66');
    this.drawPixelCircle(ctx, sunX, sunY, 37, '#f8e2a2');

    // Distant silhouette flock of 3 cranes drifting across the sunset
    ctx.fillStyle = '#38162a';
    for (let b = 0; b < 3; b++) {
      const bx = Math.round(((this.time * 9 + b * 24 + 140) % (INTERNAL_WIDTH + 60)) - 30);
      const by = Math.round(62 + b * 9 + Math.sin(this.time * 4 + b) * 2);
      const wing = Math.sin(this.time * 7 + b * 1.4) > 0 ? -1 : 1;
      ctx.fillRect(bx, by, 3, 1);
      ctx.fillRect(bx - 2, by + wing, 2, 1);
      ctx.fillRect(bx + 3, by + wing, 2, 1);
    }

    // Soft drifting diagonal sun shafts
    ctx.save();
    ctx.fillStyle = 'rgba(255, 224, 150, 0.065)';
    for (let r = 0; r < 4; r++) {
      const rx = 76 + r * 98 - camX * 0.08 + Math.sin(this.time * 0.5 + r) * 4;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx + 26, 0);
      ctx.lineTo(rx - 38, FLOOR_Y);
      ctx.lineTo(rx - 64, FLOOR_Y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Layered distant mountain ridges
    ctx.fillStyle = '#3d1925';
    for (let x = 0; x < INTERNAL_WIDTH; x += 4) {
      const mh = 34 + Math.sin((x + camX * 0.05) * 0.015 + 1.2) * 16;
      ctx.fillRect(x, Math.round(FLOOR_Y - mh), 4, Math.round(mh));
    }
    ctx.fillStyle = '#25121d';
    for (let x = 0; x < INTERNAL_WIDTH; x += 4) {
      const mh = 22 + Math.sin((x + camX * 0.09) * 0.022) * 12 + Math.cos(x * 0.048) * 5;
      ctx.fillRect(x, Math.round(FLOOR_Y - mh), 4, Math.round(mh));
    }

    // Far bamboo parallax layer
    for (const s of this.bambooStalks) {
      if (s.layer !== 0) continue;
      this.drawBambooStalk(ctx, Math.round(s.x - camX * 0.12), s.width, '#2c1b21', '#472a2a', s.phase, s.tilt, false);
    }

    // Mid bamboo parallax layer with swaying leaf clusters!
    for (const s of this.bambooStalks) {
      if (s.layer !== 1) continue;
      this.drawBambooStalk(ctx, Math.round(s.x - camX * 0.22), s.width, '#162921', '#2b4f3c', s.phase, s.tilt, s.hasLeaves);
    }

    // Bamboo canopy leaf silhouettes at top edge
    ctx.fillStyle = '#0d1a14';
    for (let x = 0; x < INTERNAL_WIDTH; x += 18) {
      const sway = Math.round(Math.sin(this.time * 1.6 + x * 0.1) * 2);
      ctx.fillRect(x + sway, 0, 12, 8 + (x % 9));
      ctx.fillRect(x + 4 + sway, 8 + (x % 9), 5, 5);
    }

    // Golden ground mist + swaying grass tufts at verge
    ctx.fillStyle = 'rgba(240, 156, 77, 0.15)';
    ctx.fillRect(0, FLOOR_Y - 18, INTERNAL_WIDTH, 18);
    ctx.fillStyle = '#1b2b1f';
    for (let x = 4; x < INTERNAL_WIDTH; x += 13) {
      const gsway = Math.round(Math.sin(this.time * 2.8 + x) * 1.2);
      const gh = 4 + (x % 5);
      ctx.fillRect(x, FLOOR_Y - gh, 1, gh);
      ctx.fillRect(x + gsway, FLOOR_Y - gh - 2, 1, 2);
    }

    // Earthen stone dueling path with moss-trimmed flagstones
    ctx.fillStyle = '#22191a';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#362724';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
    ctx.fillStyle = '#5c4136';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);

    for (let x = 6; x < INTERNAL_WIDTH; x += 28) {
      ctx.fillStyle = '#2c201e';
      ctx.fillRect(x, FLOOR_Y + 5, 22, 6);
      ctx.fillStyle = '#181112';
      ctx.fillRect(x + 22, FLOOR_Y + 5, 2, 6);
      ctx.fillStyle = '#4f382e';
      ctx.fillRect(x + 2, FLOOR_Y + 6, 14, 1);
    }
  }

  private drawBambooStalk(
    ctx: CanvasRenderingContext2D,
    baseX: number,
    width: number,
    darkCol: string,
    lightCol: string,
    phase: number,
    tilt: number,
    withLeaves: boolean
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
      ctx.fillStyle = lightCol;
      ctx.fillRect(sx - 1, sy, width + 2, 1);

      // Swaying pixel bamboo leaf sprigs off upper nodes
      if (withLeaves && (i === 2 || i === 4)) {
        const dir = (i + Math.round(phase)) % 2 === 0 ? 1 : -1;
        const leafSway = Math.round(Math.sin(this.time * 2.5 + phase + i) * 1.5);
        ctx.fillStyle = lightCol;
        ctx.fillRect(sx + (dir > 0 ? width : -7), sy + 1 + leafSway, 7, 1);
        ctx.fillRect(sx + (dir > 0 ? width + 2 : -10), sy + 2 + leafSway, 6, 1);
        ctx.fillStyle = darkCol;
        ctx.fillRect(sx + (dir > 0 ? width + 1 : -8), sy + 3 + leafSway, 5, 1);
      }
    }
  }

  // ==================== ARENA 2: MOONLIT BRIDGE (SAKURA) ====================
  private drawMoonlitBridgeBg(ctx: CanvasRenderingContext2D, camX: number): void {
    const sky = ['#070914', '#0c1124', '#141c36', '#1e294a', '#29375c'];
    const bh = Math.ceil(162 / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, INTERNAL_WIDTH, bh + 1);
      if (i > 0) {
        ctx.fillStyle = sky[i - 1];
        for (let x = 0; x < INTERNAL_WIDTH; x += 3) ctx.fillRect(x, i * bh, 1, 1);
      }
    }

    // Crisp twinkling stars
    for (let i = 0; i < 42; i++) {
      const sx = (i * 73 + 19) % INTERNAL_WIDTH;
      const sy = (i * 41 + 11) % 124;
      const twinkle = Math.sin(this.time * 2.4 + i);
      if (twinkle > 0.2) {
        ctx.fillStyle = twinkle > 0.75 ? PALETTE.sparkWhite : PALETTE.moonSilver;
        ctx.fillRect(sx, sy, 1, 1);
      }
    }

    // Full luminous moon with soft double halo + drifting cloud veil
    const moonX = Math.round(318 - camX * 0.04);
    const moonY = 66;
    this.drawPixelCircle(ctx, moonX, moonY, 44, 'rgba(180, 198, 230, 0.06)');
    this.drawPixelCircle(ctx, moonX, moonY, 32, 'rgba(216, 224, 236, 0.14)');
    this.drawPixelCircle(ctx, moonX, moonY, 24, PALETTE.moonSilver);
    this.drawPixelCircle(ctx, moonX - 2, moonY - 2, 20, PALETTE.warmIvory);

    // Subtle drifting night cloud wisps across sky & moon
    const cloudShift = Math.round((this.time * 6) % (INTERNAL_WIDTH + 140));
    ctx.fillStyle = 'rgba(20, 28, 52, 0.45)';
    ctx.fillRect(INTERNAL_WIDTH + 60 - cloudShift, 74, 86, 5);
    ctx.fillRect(INTERNAL_WIDTH + 76 - cloudShift, 71, 52, 3);
    ctx.fillRect(((INTERNAL_WIDTH + 220 - cloudShift * 0.7) % (INTERNAL_WIDTH + 120)) - 60, 48, 74, 4);

    // Distant pine silhouettes & mountain ridge across river
    ctx.fillStyle = '#0d1324';
    for (let x = 0; x < INTERNAL_WIDTH; x += 6) {
      const h = 24 + Math.sin(x * 0.028 + 1) * 11 + (x % 12 === 0 ? 7 : 0);
      ctx.fillRect(x, Math.round(166 - h), 6, Math.round(h));
    }

    // Lake / river water with shimmering moon reflection + drifting mist bank
    ctx.fillStyle = '#0b1122';
    ctx.fillRect(0, 166, INTERNAL_WIDTH, 58);
    for (let y = 170; y < 220; y += 3) {
      const ripple = Math.sin(this.time * 2.8 + y * 0.5) * 6;
      const rw = Math.max(8, 38 - (y - 166) * 0.45);
      ctx.fillStyle = y % 6 === 0 ? PALETTE.moonSilver : '#4f6185';
      ctx.fillRect(Math.round(moonX - rw / 2 + ripple), y, Math.round(rw), 1);
    }

    // Soft river fog rolling slowly behind bridge
    const fogX = Math.round((this.time * 12) % 120);
    ctx.fillStyle = 'rgba(182, 198, 224, 0.09)';
    for (let x = -120; x < INTERNAL_WIDTH + 120; x += 120) {
      ctx.fillRect(x - fogX, 184, 84, 7);
      ctx.fillRect(x + 24 - fogX, 178, 58, 5);
    }

    // Sakura branches overhanging left & right
    this.drawSakuraBranch(ctx, Math.round(-camX * 0.18), 30, 1);
    this.drawSakuraBranch(ctx, Math.round(INTERNAL_WIDTH - camX * 0.18), 42, -1);

    // Traditional vermilion bridge railing behind duelists
    const railY = FLOOR_Y - 22;
    ctx.fillStyle = '#471019';
    ctx.fillRect(0, railY, INTERNAL_WIDTH, 3);
    ctx.fillStyle = '#851c2a';
    ctx.fillRect(0, railY, INTERNAL_WIDTH, 1);
    ctx.fillStyle = '#2e0d15';
    ctx.fillRect(0, railY + 9, INTERNAL_WIDTH, 2);

    // Bridge posts with gold giboshi finials & swaying glowing paper lanterns!
    for (let px = 28, idx = 0; px < INTERNAL_WIDTH; px += 74, idx++) {
      const x = Math.round(px - camX * 0.12);
      ctx.fillStyle = '#5c1420';
      ctx.fillRect(x - 3, railY - 5, 6, 28);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(x - 3, railY - 7, 6, 3);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(x - 1, railY - 9, 2, 2);

      // Alternating glowing warm chochin lanterns hanging off bridge posts
      if (idx % 2 === 1) {
        const lsway = Math.round(Math.sin(this.time * 2.2 + idx) * 1.4);
        const lx = x + 6 + lsway;
        const ly = railY + 5;
        this.drawPixelCircle(ctx, lx + 2, ly + 4, 14, 'rgba(247, 178, 72, 0.09)');
        ctx.fillStyle = '#241418';
        ctx.fillRect(x + 3, railY + 2, 5, 1);
        ctx.fillRect(lx + 1, ly, 3, 1);
        ctx.fillStyle = '#d9582b';
        ctx.fillRect(lx, ly + 1, 5, 6);
        ctx.fillStyle = PALETTE.flameYellow;
        ctx.fillRect(lx + 1, ly + 2, 3, 4);
        ctx.fillStyle = '#241418';
        ctx.fillRect(lx + 1, ly + 7, 3, 1);
      }
    }

    // Wooden bridge deck planks + fallen sakura petals
    ctx.fillStyle = '#19141b';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#2d242e';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 4);
    ctx.fillStyle = '#524354';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);
    for (let x = 0; x < INTERNAL_WIDTH; x += 24) {
      ctx.fillStyle = '#0f0c11';
      ctx.fillRect(x, FLOOR_Y, 1, 16);
    }
    for (let x = 14; x < INTERNAL_WIDTH; x += 33) {
      ctx.fillStyle = x % 2 === 0 ? PALETTE.sakuraPink : PALETTE.sakuraLight;
      ctx.fillRect(x, FLOOR_Y + 2 + (x % 7), 2, 1);
    }
  }

  private drawSakuraBranch(ctx: CanvasRenderingContext2D, originX: number, originY: number, dir: 1 | -1): void {
    const sway = Math.sin(this.time * 1.5 + originY) * 1.5;
    ctx.fillStyle = '#140e16';
    ctx.fillRect(dir > 0 ? originX : originX - 96, originY, 96, 3);
    for (let i = 0; i < 10; i++) {
      const bx = originX + dir * (10 + i * 11);
      const by = originY + Math.sin(i * 1.4) * 9 + sway * (i / 10);
      this.drawPixelCircle(ctx, bx, by, 7 + (i % 3), '#4a2338');
      this.drawPixelCircle(ctx, bx + 1, by - 1, 5, PALETTE.sakuraPink);
      this.drawPixelCircle(ctx, bx + 2, by - 2, 2, PALETTE.sakuraLight);
    }
  }

  // ==================== ARENA 3: SNOWY SHRINE (TORII) ====================
  private drawSnowyToriiBg(ctx: CanvasRenderingContext2D, camX: number): void {
    const sky = ['#1a2438', '#27354f', '#3d4f6b', '#5d7391', '#889eb8'];
    const bh = Math.ceil(FLOOR_Y / sky.length);
    for (let i = 0; i < sky.length; i++) {
      ctx.fillStyle = sky[i];
      ctx.fillRect(0, i * bh, INTERNAL_WIDTH, bh + 1);
    }

    // Distant snowy mountain peaks
    ctx.fillStyle = '#485b78';
    for (let x = 0; x < INTERNAL_WIDTH; x += 4) {
      const h = 48 + Math.sin((x + camX * 0.04) * 0.014) * 24 + Math.cos(x * 0.033) * 10;
      ctx.fillRect(x, Math.round(FLOOR_Y - h), 4, Math.round(h));
      ctx.fillStyle = '#a4b7cf';
      ctx.fillRect(x, Math.round(FLOOR_Y - h), 4, 3);
      ctx.fillStyle = '#485b78';
    }

    // Snowy cedar forest silhouettes
    for (let x = 0; x < INTERNAL_WIDTH; x += 14) {
      const h = 38 + ((x * 17) % 34);
      const px = Math.round(x - camX * 0.08);
      ctx.fillStyle = '#243145';
      ctx.fillRect(px, FLOOR_Y - h, 4, h);
      for (let tier = 0; tier < 4; tier++) {
        const w = 10 + tier * 4;
        ctx.fillStyle = '#243145';
        ctx.fillRect(px - Math.floor(w / 2) + 2, FLOOR_Y - h + tier * 8, w, 6);
        ctx.fillStyle = PALETTE.snowMid;
        ctx.fillRect(px - Math.floor(w / 2) + 2, FLOOR_Y - h + tier * 8, w, 2);
      }
    }

    // Iconic Giant Vermilion Torii Gate with curved upturned eaves + Shimenawa rope!
    const tx = Math.round(240 - camX * 0.14);
    ctx.fillStyle = PALETTE.toriiRed;
    ctx.fillRect(tx - 54, 72, 12, FLOOR_Y - 72);
    ctx.fillRect(tx + 42, 72, 12, FLOOR_Y - 72);
    ctx.fillStyle = PALETTE.toriiBright;
    ctx.fillRect(tx - 52, 72, 4, FLOOR_Y - 72);
    ctx.fillRect(tx + 44, 72, 4, FLOOR_Y - 72);
    // Stone pillar bases
    ctx.fillStyle = '#1c2029';
    ctx.fillRect(tx - 57, FLOOR_Y - 12, 18, 12);
    ctx.fillRect(tx + 39, FLOOR_Y - 12, 18, 12);
    // Kasagi & Nuki crossbeams with curved upturned roof tips!
    ctx.fillStyle = PALETTE.toriiRed;
    ctx.fillRect(tx - 78, 66, 156, 10);
    ctx.fillRect(tx - 68, 92, 136, 8);
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(tx - 82, 62, 164, 5);
    ctx.fillRect(tx - 88, 59, 10, 4); // Left upturned eave tip
    ctx.fillRect(tx + 78, 59, 10, 4); // Right upturned eave tip
    // Snow piled on Torii top
    ctx.fillStyle = PALETTE.snowWhite;
    ctx.fillRect(tx - 80, 59, 160, 3);
    ctx.fillRect(tx - 87, 57, 9, 2);
    ctx.fillRect(tx + 78, 57, 9, 2);
    ctx.fillRect(tx - 66, 90, 132, 2);
    // Center shrine plaque
    ctx.fillStyle = '#14151c';
    ctx.fillRect(tx - 6, 74, 12, 20);
    ctx.fillStyle = PALETTE.goldMid;
    ctx.fillRect(tx - 2, 78, 4, 12);

    // Braided Shimenawa sacred straw rope & swaying paper Shide zigzags!
    for (let rx = -42; rx <= 42; rx += 3) {
      const sag = Math.round((1 - (rx / 42) * (rx / 42)) * 7);
      const thick = Math.abs(rx) < 16 ? 4 : 3;
      ctx.fillStyle = '#b89452';
      ctx.fillRect(tx + rx, 100 + sag, 3, thick);
      ctx.fillStyle = '#e0c27d';
      ctx.fillRect(tx + rx, 100 + sag, 2, 1);
    }
    const shideSway = Math.round(Math.sin(this.time * 3.4) * 2.5);
    for (const sx of [-28, -10, 10, 28]) {
      const baseSag = Math.round((1 - (sx / 42) * (sx / 42)) * 7);
      const sy = 104 + baseSag;
      ctx.fillStyle = PALETTE.snowWhite;
      ctx.fillRect(tx + sx, sy, 2, 3);
      ctx.fillRect(tx + sx + shideSway * 0.5 + 1, sy + 3, 2, 3);
      ctx.fillRect(tx + sx + shideSway, sy + 6, 2, 3);
    }

    // Stone lanterns (Toro) with flickering warm lantern glow halos!
    const flicker = Math.sin(this.time * 11) * 2;
    for (const lx of [84, 396]) {
      const sx = Math.round(lx - camX * 0.16);
      this.drawPixelCircle(ctx, sx, FLOOR_Y - 31, 18 + flicker, 'rgba(247, 182, 67, 0.12)');
      ctx.fillStyle = '#424e61';
      ctx.fillRect(sx - 4, FLOOR_Y - 26, 8, 26);
      ctx.fillRect(sx - 7, FLOOR_Y - 36, 14, 10);
      ctx.fillStyle = PALETTE.emberOrange;
      ctx.fillRect(sx - 3, FLOOR_Y - 34, 6, 6);
      ctx.fillStyle = PALETTE.flameYellow;
      ctx.fillRect(sx - 2, FLOOR_Y - 33, 4, 4);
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
    // Subtle snow drifts & shadow ripples
    for (let x = 10; x < INTERNAL_WIDTH; x += 38) {
      ctx.fillStyle = '#b4c5dc';
      ctx.fillRect(x, FLOOR_Y + 7 + (x % 5), 18, 2);
    }
  }

  // ==================== ARENA 4: BURNING DOJO (REBUILT ORGANIC FLAMES!) ====================
  private drawBurningDojoBg(ctx: CanvasRenderingContext2D, camX: number): void {
    // Deep smoked cedar hall
    ctx.fillStyle = '#110708';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, FLOOR_Y);
    ctx.fillStyle = '#240b0b';
    ctx.fillRect(0, 46, INTERNAL_WIDTH, FLOOR_Y - 46);

    // Shoji sliding screens backlit by roaring organic inferno!
    const flicker = Math.sin(this.time * 11) * 6 + Math.cos(this.time * 19) * 3;
    for (let i = 0; i < 6; i++) {
      const dx = Math.round(22 + i * 74 - camX * 0.1);
      // Smooth warm firelight gradient behind translucent shoji paper
      ctx.fillStyle = '#5c140e';
      ctx.fillRect(dx, 64, 62, FLOOR_Y - 72);
      ctx.fillStyle = '#8f2414';
      ctx.fillRect(dx + 2, 92 + Math.round(flicker * 0.3), 58, FLOOR_Y - 100);
      ctx.fillStyle = '#cc4f1d';
      ctx.fillRect(dx + 4, 134 + Math.round(flicker * 0.6), 54, FLOOR_Y - 142);

      // Continuous seamless organic flickering flames INSIDE the shoji windows
      for (let fx = 4; fx < 58; fx += 2) {
        const wave =
          Math.sin(this.time * 9.5 + (dx + fx) * 0.16) * 9 +
          Math.cos(this.time * 15.5 + fx * 0.34) * 5 +
          Math.sin(this.time * 6.2 + (dx - fx) * 0.09) * 4;
        const fh = Math.max(10, 26 + wave);
        ctx.fillStyle = '#e06c20';
        ctx.fillRect(dx + fx, Math.round(FLOOR_Y - 14 - fh), 2, Math.round(fh));
        ctx.fillStyle = '#f5b842';
        ctx.fillRect(dx + fx, Math.round(FLOOR_Y - 14 - fh * 0.55), 2, Math.round(fh * 0.55));
      }

      // Torn charred hole in two shoji panels showing hot roaring core
      if (i === 1 || i === 4) {
        ctx.fillStyle = '#140808';
        ctx.fillRect(dx + 14, 118, 22, 26);
        ctx.fillStyle = '#f28b29';
        ctx.fillRect(dx + 16, 124 + Math.round(flicker * 0.4), 18, 18);
        ctx.fillStyle = '#fff0a6';
        ctx.fillRect(dx + 20, 132 + Math.round(flicker * 0.5), 10, 10);
      }

      // Crisp dark charred shoji wooden lattice
      ctx.fillStyle = '#180c0b';
      ctx.fillRect(dx, 64, 62, 4);
      ctx.fillRect(dx, 64, 3, FLOOR_Y - 72);
      ctx.fillRect(dx + 59, 64, 3, FLOOR_Y - 72);
      for (let ly = 88; ly < FLOOR_Y - 10; ly += 22) {
        ctx.fillRect(dx, ly, 62, 2);
      }
      ctx.fillRect(dx + 30, 64, 2, FLOOR_Y - 72);
    }

    // Clean dark charred cedar wainscoting baseboard along lower wall -> MAXIMIZES fighter silhouette contrast!
    ctx.fillStyle = '#140908';
    ctx.fillRect(0, FLOOR_Y - 22, INTERNAL_WIDTH, 22);
    ctx.fillStyle = '#2c1410';
    ctx.fillRect(0, FLOOR_Y - 22, INTERNAL_WIDTH, 2);
    // Vertical cedar wainscot planks
    ctx.fillStyle = '#0d0505';
    for (let x = 0; x < INTERNAL_WIDTH; x += 18) {
      ctx.fillRect(x, FLOOR_Y - 20, 1, 20);
    }

    // Continuous organic hearth flames ONLY at far left & far right edges (keeps dueling arena clean!)
    for (let x = 0; x < INTERNAL_WIDTH; x += 2) {
      const distFromEdge = Math.min(x, INTERNAL_WIDTH - 2 - x);
      if (distFromEdge > 62) continue;
      const edgeFalloff = 1 - distFromEdge / 62;
      const h =
        edgeFalloff * (20 + Math.sin(this.time * 11 + x * 0.22) * 7 + Math.cos(this.time * 17 - x * 0.15) * 4);
      if (h > 2) {
        ctx.fillStyle = '#a82214';
        ctx.fillRect(x, Math.round(FLOOR_Y - h), 2, Math.round(h));
        if (h > 7) {
          ctx.fillStyle = '#eb7b26';
          ctx.fillRect(x, Math.round(FLOOR_Y - h * 0.62), 2, Math.round(h * 0.62));
        }
        if (h > 13) {
          ctx.fillStyle = '#fae078';
          ctx.fillRect(x, Math.round(FLOOR_Y - h * 0.3), 2, Math.round(h * 0.3));
        }
      }
    }

    // Rising dark smoke plumes drifting toward ceiling rafters
    for (const s of this.smokePlumes) {
      const alpha = Math.sin((s.life / s.maxLife) * Math.PI) * 0.22;
      this.drawPixelCircle(ctx, s.x, s.y, s.r, `rgba(12, 7, 8, ${alpha.toFixed(3)})`);
    }

    // Charred roof rafters & glowing fallen ceiling beam
    ctx.fillStyle = '#100808';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, 40);
    ctx.save();
    ctx.translate(154, 36);
    ctx.rotate(0.17);
    ctx.fillStyle = '#1c0f0d';
    ctx.fillRect(-74, 0, 168, 10);
    ctx.fillStyle = PALETTE.emberOrange;
    ctx.fillRect(46, 7, 38, 2);
    ctx.fillStyle = PALETTE.flameYellow;
    ctx.fillRect(58, 8, 16, 1);
    ctx.restore();

    // Scorched hardwood dojo floor with warm reflected firelight planks
    ctx.fillStyle = '#180f0d';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#331e17';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
    ctx.fillStyle = '#7a3f24';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);
    for (let x = 18; x < INTERNAL_WIDTH; x += 38) {
      ctx.fillStyle = 'rgba(235, 118, 42, 0.16)';
      ctx.fillRect(x, FLOOR_Y + 3, 20, 2);
      ctx.fillStyle = '#0d0706';
      ctx.fillRect(x - 4, FLOOR_Y + 1, 1, 18);
    }
  }

  // ==================== ARENA 5: CRIMSON PAGODA ROOF (STORM) ====================
  private drawCrimsonPagodaBg(ctx: CanvasRenderingContext2D, camX: number): void {
    const flash = this.lightningFlash > 0.22;
    ctx.fillStyle = flash ? '#38486b' : '#090a14';
    ctx.fillRect(0, 0, INTERNAL_WIDTH, FLOOR_Y);
    ctx.fillStyle = flash ? '#546894' : '#121629';
    ctx.fillRect(0, 52, INTERNAL_WIDTH, 116);

    // Rolling storm clouds across upper sky
    const cShift = Math.round((this.time * 14) % 160);
    ctx.fillStyle = flash ? '#2b3854' : '#0d1020';
    for (let x = -160; x < INTERNAL_WIDTH + 160; x += 160) {
      ctx.fillRect(x - cShift, 18, 112, 16);
      ctx.fillRect(x + 26 - cShift, 10, 72, 12);
    }

    // Forked jagged lightning bolt during flash!
    if (this.lightningFlash > 0.42) {
      ctx.fillStyle = PALETTE.sparkWhite;
      let lx = Math.round(this.lightningX);
      for (let ly = 0; ly < 168; ly += 12) {
        const stepX = (ly % 24 === 0 ? 1 : -1) * (10 + (ly % 7));
        const nextX = lx + stepX;
        ctx.fillRect(lx, ly, 2, 12);
        ctx.fillRect(Math.min(lx, nextX), ly + 11, Math.abs(stepX) + 2, 2);
        // Secondary branch fork!
        if (ly === 48 || ly === 96) {
          ctx.fillStyle = 'rgba(205, 228, 255, 0.78)';
          ctx.fillRect(lx + (stepX > 0 ? -18 : 6), ly + 4, 14, 1);
          ctx.fillRect(lx + (stepX > 0 ? -24 : 18), ly + 5, 1, 14);
          ctx.fillStyle = PALETTE.sparkWhite;
        }
        lx = nextX;
      }
    }

    // Distant storm-lit mountain silhouette
    ctx.fillStyle = flash ? '#1d243b' : '#0c0e1a';
    for (let x = 0; x < INTERNAL_WIDTH; x += 6) {
      const mh = 34 + Math.sin(x * 0.02 + 2) * 16;
      ctx.fillRect(x, Math.round(FLOOR_Y - mh), 6, Math.round(mh));
    }

    // Multi-tier Crimson Pagoda spire behind arena with swaying crimson lanterns!
    const px = Math.round(240 - camX * 0.08);
    const lSway = Math.round(Math.sin(this.time * 4.5) * 1.6);
    for (let tier = 0; tier < 3; tier++) {
      const ty = 122 + tier * 33;
      const tw = 96 + tier * 38;
      const leftX = px - Math.floor(tw / 2);
      const rightX = px + Math.floor(tw / 2);

      ctx.fillStyle = flash ? '#241a29' : '#120d17';
      ctx.fillRect(leftX, ty, tw, 12);
      // Curved upturned eaves tips
      ctx.fillRect(leftX - 9, ty - 4, 12, 5);
      ctx.fillRect(rightX - 3, ty - 4, 12, 5);
      // Glowing crimson lantern windows
      ctx.fillStyle = '#a81726';
      ctx.fillRect(px - 18, ty + 12, 6, 12);
      ctx.fillRect(px + 12, ty + 12, 6, 12);
      ctx.fillStyle = PALETTE.emberOrange;
      ctx.fillRect(px - 16, ty + 15, 2, 6);
      ctx.fillRect(px + 14, ty + 15, 2, 6);

      // Hanging glowing lanterns under upturned eave corners
      for (const ex of [leftX - 6, rightX + 4]) {
        this.drawPixelCircle(ctx, ex + lSway, ty + 6, 8, 'rgba(232, 30, 52, 0.14)');
        ctx.fillStyle = PALETTE.crimsonGlow;
        ctx.fillRect(ex - 1 + lSway, ty + 3, 3, 5);
        ctx.fillStyle = PALETTE.flameYellow;
        ctx.fillRect(ex + lSway, ty + 4, 1, 3);
      }
    }

    // Ornate finial spire (Sorin)
    ctx.fillStyle = '#1b1524';
    ctx.fillRect(px - 2, 74, 4, 50);
    ctx.fillStyle = PALETTE.goldMid;
    ctx.fillRect(px - 4, 92, 8, 2);
    ctx.fillRect(px - 3, 84, 6, 2);

    // Wet Kawara tiled pagoda roof deck (arena floor)
    ctx.fillStyle = '#11121e';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, INTERNAL_HEIGHT - FLOOR_Y);
    ctx.fillStyle = '#252940';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 5);
    // Wet silver rain sheen along tile ridge
    ctx.fillStyle = flash ? PALETTE.sparkWhite : '#58658a';
    ctx.fillRect(0, FLOOR_Y, INTERNAL_WIDTH, 1);

    for (let x = 0; x < INTERNAL_WIDTH; x += 14) {
      ctx.fillStyle = '#0a0b13';
      ctx.fillRect(x, FLOOR_Y + 2, 2, 18);
      ctx.fillStyle = flash ? '#4e5b82' : '#343b57';
      ctx.fillRect(x + 2, FLOOR_Y + 3, 2, 14);
    }

    // Crimson eaves trim below roof edge
    ctx.fillStyle = '#63111d';
    ctx.fillRect(0, FLOOR_Y + 20, INTERNAL_WIDTH, 5);
    ctx.fillStyle = PALETTE.goldDark;
    ctx.fillRect(0, FLOOR_Y + 20, INTERNAL_WIDTH, 1);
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
