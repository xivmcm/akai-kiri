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
  sayaKatana: HTMLCanvasElement;
  sayaOdachi: HTMLCanvasElement;
  sayaWakizashi: HTMLCanvasElement;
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
  px(ctx, cx - 2, cy + 2, 4, 1, app.skinShadow);

  // Eye (facing right)
  px(ctx, cx + 1, cy - 1, 2, 1, app.eyeGlow ?? PALETTE.voidInk);
  if (app.eyeGlow) {
    px(ctx, cx + 2, cy - 1, 1, 1, PALETTE.sparkWhite);
  }

  // Hair / Headgear
  if (armored && (app.headgear === 'kabuto' || app.headgear === 'oni_kabuto' || app.headgear === 'horned_kabuto')) {
    px(ctx, cx - 5, cy - 5, 10, 4, app.armor);
    px(ctx, cx - 4, cy - 6, 8, 2, app.armor);
    px(ctx, cx - 2, cy - 6, 4, 1, app.armorHighlight);
    px(ctx, cx - 4, cy - 4, 2, 3, PALETTE.voidInk);
    // Shikoro neck plates
    px(ctx, cx - 6, cy - 1, 4, 4, app.armor);
    px(ctx, cx - 5, cy, 2, 1, app.armorHighlight);
    px(ctx, cx - 6, cy + 2, 4, 1, PALETTE.voidInk);
    // Visor brim
    px(ctx, cx - 3, cy - 2, 8, 1, app.armorHighlight);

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
    const hatBase = app.headgear === 'straw_kasa' ? '#bfa36a' : '#2a2420';
    const hatShade = app.headgear === 'straw_kasa' ? '#826a3c' : '#141110';
    const hatHigh = app.headgear === 'straw_kasa' ? '#e6cf98' : '#4a403a';

    px(ctx, cx - 3, cy - 2, 6, 2, PALETTE.voidInk);
    px(ctx, cx - 9, cy - 3, 18, 2, hatShade);
    px(ctx, cx - 8, cy - 4, 16, 1, hatBase);
    px(ctx, cx - 6, cy - 5, 12, 1, hatBase);
    px(ctx, cx - 4, cy - 6, 8, 1, hatHigh);
    px(ctx, cx - 2, cy - 7, 4, 1, hatHigh);
    for (let x = -7; x <= 7; x += 3) {
      px(ctx, cx + x, cy - 4, 1, 1, hatHigh);
    }
  } else if (app.headgear === 'shinobi_hood') {
    px(ctx, cx - 4, cy - 4, 8, 8, app.kimono);
    px(ctx, cx - 4, cy - 4, 3, 8, app.kimonoShadow);
    px(ctx, cx - 3, cy - 3, 7, 1, PALETTE.steelMid);
    px(ctx, cx + 1, cy - 3, 2, 1, PALETTE.steelBright);
    px(ctx, cx, cy - 1, 3, 1, app.skin);
    px(ctx, cx + 1, cy - 1, 2, 1, app.eyeGlow ?? PALETTE.voidInk);
  } else {
    px(ctx, cx - 4, cy - 4, 8, 3, app.hairColor);
    px(ctx, cx - 4, cy - 2, 2, 4, app.hairColor);
    px(ctx, cx - 6, cy - 6, 4, 3, app.hairColor);
    px(ctx, cx - 3, cy - 5, 1, 2, app.obi);
    px(ctx, cx - 2, cy - 4, 3, 1, '#2b2d3c');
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

  px(ctx, 4, 2, 8, 16, app.kimono);
  px(ctx, 4, 2, 3, 16, app.kimonoShadow);

  // Crossed kimono collar
  px(ctx, 7, 2, 3, 4, PALETTE.warmIvory);
  px(ctx, 8, 3, 2, 3, app.kimono);
  px(ctx, 8, 2, 2, 2, app.skin);

  if (armored) {
    px(ctx, 3, 4, 10, 11, app.armor);
    px(ctx, 3, 4, 3, 11, PALETTE.voidInk);
    for (let y = 5; y <= 13; y += 2) {
      px(ctx, 5, y, 7, 1, app.armorHighlight);
      px(ctx, 4, y + 1, 9, 1, PALETTE.voidInk);
    }
    px(ctx, 6, 5, 1, 9, app.haoriTrim);
    px(ctx, 10, 5, 1, 9, app.haoriTrim);
    px(ctx, 3, 16, 10, 4, app.armor);
    px(ctx, 4, 17, 3, 2, app.armorHighlight);
    px(ctx, 9, 17, 3, 2, app.armorHighlight);
  } else {
    px(ctx, 3, 3, 10, 14, app.haori);
    px(ctx, 3, 3, 3, 14, app.haoriShadow);
    px(ctx, 9, 5, 2, 11, app.kimono);
    px(ctx, 3, 15, 10, 2, app.haoriTrim);
    for (let x = 4; x < 12; x += 2) {
      px(ctx, x, 15, 1, 1, app.haoriShadow);
    }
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

function buildUpperArm(app: FighterAppearance): HTMLCanvasElement {
  // 5x9 centered around x=2, shoulder at y=0, elbow at y=8
  const [c, ctx] = createCanvas(5, 9);
  px(ctx, 1, 0, 3, 9, app.haori);
  px(ctx, 1, 0, 1, 9, app.haoriShadow);
  // Subtle haori sleeve flare
  px(ctx, 0, 2, 1, 5, app.haoriShadow);
  px(ctx, 4, 1, 1, 4, app.haoriTrim);
  return c;
}

function buildForearm(app: FighterAppearance, armored: boolean): HTMLCanvasElement {
  // 5x10 centered around x=2, elbow at y=0, gripping fist right at y=7..9
  const [c, ctx] = createCanvas(5, 10);
  if (armored) {
    // Lacquered Kote armored vambrace + gauntlet fist
    px(ctx, 1, 0, 3, 7, app.armor);
    px(ctx, 1, 0, 1, 7, PALETTE.voidInk);
    px(ctx, 2, 1, 2, 1, app.armorHighlight);
    px(ctx, 2, 4, 2, 1, app.armorHighlight);
    px(ctx, 1, 6, 3, 1, app.haoriTrim); // Wrist cuff
    // Armored gauntlet fist gripping hilt
    px(ctx, 1, 7, 3, 3, app.armor);
    px(ctx, 2, 7, 2, 2, app.armorHighlight);
  } else {
    // Tight kimono wrist wrap + visible skin fist gripping hilt!
    px(ctx, 1, 0, 3, 6, app.kimono);
    px(ctx, 1, 0, 1, 6, app.kimonoShadow);
    px(ctx, 1, 5, 3, 1, app.obi); // Wrist wrap / tekko
    // Crisp bare fist at hand joint (y=6..9)
    px(ctx, 1, 6, 3, 3, app.skin);
    px(ctx, 1, 6, 1, 3, app.skinShadow);
    px(ctx, 2, 8, 2, 1, app.skinShadow);
  }
  return c;
}

function buildLegPart(w: number, h: number, base: string, shade: string, accent?: string, sandal?: boolean): HTMLCanvasElement {
  const [c, ctx] = createCanvas(w, h);
  px(ctx, 0, 0, w, h, base);
  px(ctx, 0, 0, Math.max(1, Math.floor(w * 0.35)), h, shade);
  if (accent) {
    px(ctx, 1, Math.floor(h * 0.25), w - 2, 1, accent);
    px(ctx, 1, Math.floor(h * 0.55), w - 2, 1, accent);
  }
  if (sandal) {
    // Crisp white tabi sock & dark waraji sandal at bottom of shin
    px(ctx, 0, h - 3, w, 2, '#d8d2c5');
    px(ctx, 0, h - 1, w + 1 > w ? w : w, 1, PALETTE.voidInk);
  }
  return c;
}

function buildSaya(app: FighterAppearance, length: number): HTMLCanvasElement {
  const [c, ctx] = createCanvas(length + 4, 5);
  px(ctx, 0, 2, length, 2, app.saya);
  px(ctx, 0, 3, length, 1, PALETTE.voidInk);
  // Subtle curve highlight & sageo cord
  px(ctx, 2, 2, Math.max(4, length - 6), 1, app.saya);
  px(ctx, length - 3, 2, 4, 2, app.sayaAccent);
  px(ctx, 5, 1, 4, 3, app.sayaAccent);
  px(ctx, 0, 2, 2, 2, PALETTE.goldMid); // Koiguchi mouth rim
  return c;
}

function buildWeapon(weapon: WeaponId, app: FighterAppearance): HTMLCanvasElement {
  // IMPORTANT: All blades are drawn pointing RIGHT (+x) with:
  // - Dark spine (mune) on TOP (-y)
  // - Bright razor cutting edge (ha) on BOTTOM (+y) so downward slashes cut with the SHARP EDGE!
  // - Slight convex upward sori curve toward spine near the tip (kissaki)!
  if (weapon === 'katana') {
    // 45x7 horizontal: tsuka 0..10 (front hand x=8, back hand x=3), tsuba x=10..11, blade 12..44
    const [c, ctx] = createCanvas(45, 7);
    // Kashira pommel cap
    px(ctx, 0, 2, 2, 3, PALETTE.goldMid);
    // Tsuka diamond-wrapped hilt
    px(ctx, 2, 2, 8, 3, PALETTE.voidInk);
    for (let x = 2; x < 10; x += 2) {
      px(ctx, x, 3, 1, 1, app.obi);
      px(ctx, x + 1, 2, 1, 1, PALETTE.warmIvory);
    }
    // Tsuba guard
    px(ctx, 10, 1, 2, 5, PALETTE.goldMid);
    px(ctx, 10, 1, 1, 2, PALETTE.goldBright);
    // Habaki brass collar
    px(ctx, 12, 2, 2, 3, PALETTE.goldDark);
    // Blade body: spine dark on top (y=2), bright hamon razor edge on bottom (y=4)
    px(ctx, 14, 2, 18, 1, PALETTE.steelDark);
    px(ctx, 14, 3, 18, 1, PALETTE.steelMid);
    px(ctx, 14, 4, 18, 1, PALETTE.steelBright);
    // Gentle sori upward curve toward spine in final third
    px(ctx, 32, 1, 8, 1, PALETTE.steelMid);
    px(ctx, 32, 2, 9, 1, PALETTE.steelBright);
    px(ctx, 32, 3, 8, 1, PALETTE.sparkWhite);
    // Kissaki razor point
    px(ctx, 40, 1, 4, 1, PALETTE.sparkWhite);
    px(ctx, 41, 2, 3, 1, PALETTE.steelBright);
    return c;
  }

  if (weapon === 'odachi') {
    // Massive 62x8 two-handed greatsword: tsuka 0..16 (front hand x=13, back hand x=5), tsuba 16..17, blade 18..61
    const [c, ctx] = createCanvas(62, 8);
    px(ctx, 0, 3, 2, 3, PALETTE.goldBright);
    px(ctx, 2, 3, 14, 3, PALETTE.voidInk);
    for (let x = 2; x < 15; x += 2) {
      px(ctx, x, 4, 1, 1, PALETTE.bloodBright);
      px(ctx, x + 1, 3, 1, 1, PALETTE.goldDark);
    }
    // Heavy ornate tsuba
    px(ctx, 16, 1, 2, 7, PALETTE.goldMid);
    px(ctx, 16, 1, 1, 3, PALETTE.goldBright);
    px(ctx, 18, 3, 2, 3, PALETTE.goldMid);
    // Broad, imposing curved greatsword blade (cutting edge on bottom!)
    px(ctx, 20, 3, 24, 1, PALETTE.steelDark);
    px(ctx, 20, 4, 24, 1, PALETTE.steelMid);
    px(ctx, 20, 5, 24, 1, PALETTE.steelBright);
    // Sori curve up toward tip
    px(ctx, 44, 2, 11, 1, PALETTE.steelDark);
    px(ctx, 44, 3, 12, 1, PALETTE.steelMid);
    px(ctx, 44, 4, 12, 1, PALETTE.sparkWhite);
    // Massive kissaki tip
    px(ctx, 56, 1, 5, 2, PALETTE.sparkWhite);
    px(ctx, 55, 3, 5, 1, PALETTE.steelBright);
    return c;
  }

  if (weapon === 'wakizashi') {
    // Fast short blade 31x6: tsuka 0..7 (hand x=5), tsuba 7..8, blade 9..30
    const [c, ctx] = createCanvas(31, 6);
    px(ctx, 0, 2, 7, 2, PALETTE.voidInk);
    px(ctx, 2, 2, 1, 2, app.sayaAccent);
    px(ctx, 4, 2, 1, 2, app.sayaAccent);
    px(ctx, 7, 1, 2, 4, PALETTE.steelBright);
    // Sharp edge on bottom
    px(ctx, 9, 2, 14, 1, PALETTE.steelDark);
    px(ctx, 9, 3, 15, 1, PALETTE.steelBright);
    px(ctx, 23, 1, 6, 1, PALETTE.steelBright);
    px(ctx, 24, 2, 6, 1, PALETTE.sparkWhite);
    return c;
  }

  // Naginata: long polearm 66x8, front hand x=32, back hand x=18 (14px apart along shaft!)
  const [c, ctx] = createCanvas(66, 8);
  // Metal butt cap (ishizuki)
  px(ctx, 0, 3, 3, 2, PALETTE.steelMid);
  // Lacquered hardwood shaft with decorative grip bands
  px(ctx, 3, 3, 41, 2, '#3b1e16');
  px(ctx, 3, 3, 41, 1, '#633528');
  px(ctx, 16, 3, 4, 2, PALETTE.voidInk); // Back grip wrap
  px(ctx, 30, 3, 4, 2, PALETTE.voidInk); // Front grip wrap
  // Gold collar & hanging crimson silk tassel
  px(ctx, 41, 2, 4, 4, PALETTE.goldMid);
  px(ctx, 42, 2, 2, 1, PALETTE.goldBright);
  px(ctx, 39, 5, 2, 3, PALETTE.bloodBright);
  px(ctx, 40, 6, 1, 2, PALETTE.crimsonGlow);
  // Broad sweeping glaive blade (cutting edge on bottom!)
  px(ctx, 45, 2, 12, 1, PALETTE.steelDark);
  px(ctx, 45, 3, 14, 2, PALETTE.steelMid);
  px(ctx, 45, 5, 13, 1, PALETTE.steelBright);
  // Swept wide tip
  px(ctx, 57, 1, 7, 2, PALETTE.steelBright);
  px(ctx, 58, 3, 7, 1, PALETTE.sparkWhite);
  px(ctx, 63, 1, 3, 2, PALETTE.sparkWhite);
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
    upperArm: buildUpperArm(app),
    forearm: buildForearm(app, false),
    forearmArmored: buildForearm(app, true),
    thigh: buildLegPart(5, 10, app.kimono, app.kimonoShadow),
    shin: buildLegPart(4, 10, app.kimonoShadow, PALETTE.voidInk, '#cfc7b8', true),
    shinArmored: buildLegPart(4, 10, app.armor, PALETTE.voidInk, app.armorHighlight, true),
    sayaKatana: buildSaya(app, 28),
    sayaOdachi: buildSaya(app, 42),
    sayaWakizashi: buildSaya(app, 18),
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
