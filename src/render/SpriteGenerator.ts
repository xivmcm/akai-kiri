import { FighterAppearance, WeaponId } from '../types';
import { PALETTE } from './Palette';

export interface FighterSpritePack {
  headNoArmor: HTMLCanvasElement;
  headArmored: HTMLCanvasElement;
  torsoNoArmor: HTMLCanvasElement;
  torsoArmored: HTMLCanvasElement;
  upperArm: HTMLCanvasElement;
  forearm: HTMLCanvasElement;
  forearmArmored: HTMLCanvasElement;
  thigh: HTMLCanvasElement;
  shin: HTMLCanvasElement;
  shinArmored: HTMLCanvasElement;
  saya: HTMLCanvasElement;
  weapons: Record<WeaponId, HTMLCanvasElement>;
}

const spriteCache = new Map<string, FighterSpritePack>();

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function appearanceKey(app: FighterAppearance): string {
  return [
    app.skin,
    app.kimono,
    app.haori,
    app.haoriTrim,
    app.obi,
    app.armor,
    app.armorHighlight,
    app.saya,
    app.sayaAccent,
    app.headgear,
    app.hairColor,
    app.eyeGlow ?? '',
  ].join('|');
}

function buildHead(app: FighterAppearance, armored: boolean): HTMLCanvasElement {
  // 20x20 sprite, center around (10, 12)
  const [c, ctx] = createCanvas(20, 20);
  const cx = 10;
  const cy = 12;

  // Neck
  px(ctx, cx - 1, cy + 2, 3, 3, app.skinShadow);

  // Face base
  px(ctx, cx - 3, cy - 3, 6, 6, app.skin);
  px(ctx, cx - 3, cy - 3, 2, 6, app.skinShadow);
  // Jawline shadow
  px(ctx, cx - 2, cy + 2, 4, 1, app.skinShadow);

  // Eye (facing right)
  px(ctx, cx + 1, cy - 1, 2, 1, app.eyeGlow ?? PALETTE.voidInk);
  if (app.eyeGlow) {
    px(ctx, cx + 2, cy - 1, 1, 1, PALETTE.sparkWhite);
  }

  // Hair / Headgear
  if (armored && (app.headgear === 'kabuto' || app.headgear === 'oni_kabuto' || app.headgear === 'horned_kabuto')) {
    // Detailed Samurai Kabuto helmet with shikoro neck guard & gold maedate crest
    px(ctx, cx - 5, cy - 5, 10, 4, app.armor);
    px(ctx, cx - 4, cy - 6, 8, 2, app.armor);
    px(ctx, cx - 2, cy - 6, 4, 1, app.armorHighlight);
    px(ctx, cx - 4, cy - 4, 2, 3, PALETTE.voidInk);
    // Shikoro neck plates (dithered shading)
    px(ctx, cx - 6, cy - 1, 4, 4, app.armor);
    px(ctx, cx - 5, cy, 2, 1, app.armorHighlight);
    px(ctx, cx - 6, cy + 2, 4, 1, PALETTE.voidInk);
    // Visor brim
    px(ctx, cx - 3, cy - 2, 8, 1, app.armorHighlight);

    // Maedate (Golden crescent / horns)
    if (app.headgear === 'oni_kabuto' || app.headgear === 'horned_kabuto') {
      px(ctx, cx + 1, cy - 10, 2, 5, PALETTE.goldMid);
      px(ctx, cx + 2, cy - 11, 2, 3, PALETTE.goldBright);
      px(ctx, cx - 2, cy - 9, 2, 4, PALETTE.goldDark);
      // Oni menpo face mask
      px(ctx, cx - 1, cy, 4, 3, app.armor);
      px(ctx, cx + 1, cy + 1, 2, 1, PALETTE.bloodBright);
    } else {
      // Classic crescent kabuto crest
      px(ctx, cx + 1, cy - 8, 1, 4, PALETTE.goldBright);
      px(ctx, cx + 2, cy - 9, 2, 2, PALETTE.goldMid);
      px(ctx, cx, cy - 8, 1, 2, PALETTE.goldMid);
    }
  } else if (app.headgear === 'straw_kasa' || app.headgear === 'ronin_hat') {
    // Wide conical ronin straw hat (Kasa) with woven pixel dithering
    const hatBase = app.headgear === 'straw_kasa' ? '#bfa36a' : '#2a2420';
    const hatShade = app.headgear === 'straw_kasa' ? '#826a3c' : '#141110';
    const hatHigh = app.headgear === 'straw_kasa' ? '#e6cf98' : '#4a403a';

    // Shadow over eyes
    px(ctx, cx - 3, cy - 2, 6, 2, PALETTE.voidInk);
    // Wide brim
    px(ctx, cx - 9, cy - 3, 18, 2, hatShade);
    px(ctx, cx - 8, cy - 4, 16, 1, hatBase);
    px(ctx, cx - 6, cy - 5, 12, 1, hatBase);
    px(ctx, cx - 4, cy - 6, 8, 1, hatHigh);
    px(ctx, cx - 2, cy - 7, 4, 1, hatHigh);
    // Woven pixel texture
    for (let x = -7; x <= 7; x += 3) {
      px(ctx, cx + x, cy - 4, 1, 1, hatHigh);
    }
  } else if (app.headgear === 'shinobi_hood') {
    // Full dark shinobi cowl & mask
    px(ctx, cx - 4, cy - 4, 8, 8, app.kimono);
    px(ctx, cx - 4, cy - 4, 3, 8, app.kimonoShadow);
    // Headband metal plate
    px(ctx, cx - 3, cy - 3, 7, 1, PALETTE.steelMid);
    px(ctx, cx + 1, cy - 3, 2, 1, PALETTE.steelBright);
    // Eye slit
    px(ctx, cx, cy - 1, 3, 1, app.skin);
    px(ctx, cx + 1, cy - 1, 2, 1, app.eyeGlow ?? PALETTE.voidInk);
  } else {
    // Unarmored samurai hair & chonmage topknot
    px(ctx, cx - 4, cy - 4, 8, 3, app.hairColor);
    px(ctx, cx - 4, cy - 2, 2, 4, app.hairColor);
    // Topknot bun
    px(ctx, cx - 6, cy - 6, 4, 3, app.hairColor);
    px(ctx, cx - 3, cy - 5, 1, 2, app.obi); // hair tie
    // Subtle hair highlight
    px(ctx, cx - 2, cy - 4, 3, 1, '#2b2d3c');
    // Headband if armored flag is false on kabuto fighter (helmet knocked off!)
    if (armored) {
      px(ctx, cx - 4, cy - 5, 8, 3, app.armor);
      px(ctx, cx - 2, cy - 5, 4, 1, app.armorHighlight);
    }
  }

  return c;
}

function buildTorso(app: FighterAppearance, armored: boolean): HTMLCanvasElement {
  // 16x22 sprite, anchor at center (8, 11)
  const [c, ctx] = createCanvas(16, 22);

  // Inner kimono base
  px(ctx, 4, 2, 8, 16, app.kimono);
  px(ctx, 4, 2, 3, 16, app.kimonoShadow);

  // Crossed kimono collar (V-neck)
  px(ctx, 7, 2, 3, 4, PALETTE.warmIvory);
  px(ctx, 8, 3, 2, 3, app.kimono);
  px(ctx, 8, 2, 2, 2, app.skin);

  if (armored) {
    // Samurai Do (lacquered lamellar cuirass)
    px(ctx, 3, 4, 10, 11, app.armor);
    px(ctx, 3, 4, 3, 11, PALETTE.voidInk);
    // Horizontal armor lames with metallic highlights
    for (let y = 5; y <= 13; y += 2) {
      px(ctx, 5, y, 7, 1, app.armorHighlight);
      px(ctx, 4, y + 1, 9, 1, PALETTE.voidInk);
    }
    // Gold lacing (odoshi)
    px(ctx, 6, 5, 1, 9, app.haoriTrim);
    px(ctx, 10, 5, 1, 9, app.haoriTrim);
    // Kusazuri tassets over hips
    px(ctx, 3, 16, 10, 4, app.armor);
    px(ctx, 4, 17, 3, 2, app.armorHighlight);
    px(ctx, 9, 17, 3, 2, app.armorHighlight);
  } else {
    // Haori overcoat with crisp shading & trim
    px(ctx, 3, 3, 10, 14, app.haori);
    px(ctx, 3, 3, 3, 14, app.haoriShadow);
    // Open front showing kimono
    px(ctx, 9, 5, 2, 11, app.kimono);
    // Trim & hem pattern
    px(ctx, 3, 15, 10, 2, app.haoriTrim);
    for (let x = 4; x < 12; x += 2) {
      px(ctx, x, 15, 1, 1, app.haoriShadow);
    }
    // Hakama waist pleats
    px(ctx, 3, 17, 10, 4, app.kimonoShadow);
    px(ctx, 5, 17, 2, 4, app.kimono);
    px(ctx, 9, 17, 2, 4, app.kimono);
  }

  // Obi sash
  px(ctx, 3, 13, 10, 3, app.obi);
  px(ctx, 3, 15, 10, 1, PALETTE.voidInk);
  px(ctx, 7, 13, 3, 1, app.haoriTrim);

  return c;
}

function buildLimb(w: number, h: number, base: string, shade: string, accent?: string): HTMLCanvasElement {
  const [c, ctx] = createCanvas(w, h);
  px(ctx, 0, 0, w, h, base);
  px(ctx, 0, 0, Math.max(1, Math.floor(w * 0.35)), h, shade);
  if (accent) {
    px(ctx, 1, Math.floor(h * 0.3), w - 2, 1, accent);
    px(ctx, 1, Math.floor(h * 0.65), w - 2, 1, accent);
  }
  return c;
}

function buildSaya(app: FighterAppearance): HTMLCanvasElement {
  // 28x4 horizontal scabbard, anchor at left (4, 2)
  const [c, ctx] = createCanvas(28, 4);
  px(ctx, 0, 1, 26, 2, app.saya);
  px(ctx, 0, 2, 26, 1, PALETTE.voidInk);
  // Kojiri tip & sageo cord accent
  px(ctx, 24, 1, 3, 2, app.sayaAccent);
  px(ctx, 5, 0, 4, 3, app.sayaAccent);
  px(ctx, 1, 1, 2, 2, PALETTE.goldMid);
  return c;
}

function buildWeapon(weapon: WeaponId, app: FighterAppearance): HTMLCanvasElement {
  if (weapon === 'katana') {
    // 44x6 horizontal, hilt at x=6, blade extends right to x=42
    const [c, ctx] = createCanvas(44, 6);
    // Tsuka (wrapped hilt)
    px(ctx, 0, 2, 9, 2, PALETTE.voidInk);
    for (let x = 1; x < 8; x += 2) px(ctx, x, 2, 1, 2, app.obi);
    // Tsuba (guard)
    px(ctx, 9, 1, 2, 4, PALETTE.goldMid);
    // Blade with subtle curve & hamon edge
    px(ctx, 11, 2, 24, 2, PALETTE.steelMid);
    px(ctx, 11, 2, 24, 1, PALETTE.steelBright);
    px(ctx, 35, 1, 6, 2, PALETTE.steelBright);
    px(ctx, 41, 1, 2, 1, PALETTE.sparkWhite);
    return c;
  }

  if (weapon === 'odachi') {
    // Massive 60x7 two-handed greatsword, hilt at x=10
    const [c, ctx] = createCanvas(60, 7);
    px(ctx, 0, 3, 14, 2, PALETTE.voidInk);
    for (let x = 1; x < 13; x += 2) px(ctx, x, 3, 1, 2, PALETTE.bloodDeep);
    px(ctx, 14, 1, 2, 5, PALETTE.goldBright);
    px(ctx, 16, 2, 34, 3, PALETTE.steelDark);
    px(ctx, 16, 2, 34, 2, PALETTE.steelMid);
    px(ctx, 16, 2, 34, 1, PALETTE.steelBright);
    px(ctx, 50, 1, 7, 2, PALETTE.steelBright);
    px(ctx, 57, 1, 3, 1, PALETTE.sparkWhite);
    return c;
  }

  if (weapon === 'wakizashi') {
    // Fast short blade 30x5, hilt at x=5
    const [c, ctx] = createCanvas(30, 5);
    px(ctx, 0, 2, 6, 2, PALETTE.voidInk);
    px(ctx, 2, 2, 2, 2, app.sayaAccent);
    px(ctx, 6, 1, 2, 3, PALETTE.steelBright);
    px(ctx, 8, 2, 16, 2, PALETTE.steelMid);
    px(ctx, 8, 2, 16, 1, PALETTE.steelBright);
    px(ctx, 24, 1, 5, 2, PALETTE.sparkWhite);
    return c;
  }

  // Naginata: long polearm 62x7, grip around x=24
  const [c, ctx] = createCanvas(62, 7);
  // Lacquered shaft
  px(ctx, 0, 3, 42, 2, '#3b1e16');
  px(ctx, 0, 3, 42, 1, '#5e3226');
  // Gold collars & tassel
  px(ctx, 38, 2, 4, 4, PALETTE.goldMid);
  px(ctx, 36, 4, 2, 3, PALETTE.bloodBright);
  // Curved wide naginata glaive blade
  px(ctx, 42, 2, 12, 3, PALETTE.steelMid);
  px(ctx, 42, 2, 14, 1, PALETTE.steelBright);
  px(ctx, 54, 1, 6, 3, PALETTE.steelBright);
  px(ctx, 59, 0, 3, 2, PALETTE.sparkWhite);
  return c;
}

export function getFighterSprites(app: FighterAppearance): FighterSpritePack {
  const key = appearanceKey(app);
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const pack: FighterSpritePack = {
    headNoArmor: buildHead(app, false),
    headArmored: buildHead(app, true),
    torsoNoArmor: buildTorso(app, false),
    torsoArmored: buildTorso(app, true),
    upperArm: buildLimb(4, 9, app.haori, app.haoriShadow),
    forearm: buildLimb(3, 8, app.kimono, app.kimonoShadow, app.skin),
    forearmArmored: buildLimb(4, 8, app.armor, PALETTE.voidInk, app.armorHighlight),
    thigh: buildLimb(5, 10, app.kimono, app.kimonoShadow),
    shin: buildLimb(4, 10, app.kimonoShadow, PALETTE.voidInk, '#cfc7b8'),
    shinArmored: buildLimb(4, 10, app.armor, PALETTE.voidInk, app.armorHighlight),
    saya: buildSaya(app),
    weapons: {
      katana: buildWeapon('katana', app),
      odachi: buildWeapon('odachi', app),
      wakizashi: buildWeapon('wakizashi', app),
      naginata: buildWeapon('naginata', app),
    },
  };

  spriteCache.set(key, pack);
  return pack;
}
