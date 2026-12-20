import { FighterAppearance, SkinUnlock } from '../types';

export const PALETTE = {
  // Core Sumi-e / Katana ZERO / First Cut tones
  voidInk: '#0a090e',
  deepIndigo: '#131526',
  midnightBlue: '#1d223b',
  duskSlate: '#2e3552',
  mistAsh: '#5a637a',
  fogGrey: '#8b95a8',
  moonSilver: '#d8e0ec',
  ricePaper: '#ece4d0',
  warmIvory: '#f6f0e2',

  // Crimson / Blood / Accent
  bloodDark: '#4a060d',
  bloodDeep: '#7c0a16',
  bloodBright: '#b81122',
  crimsonGlow: '#e81e34',
  sakuraPink: '#e895a8',
  sakuraLight: '#f8c8d4',

  // Gold / Steel / Fire
  goldDark: '#8a5d1c',
  goldMid: '#cfa042',
  goldBright: '#f6d67a',
  steelDark: '#485266',
  steelMid: '#8a98b0',
  steelBright: '#dce6f4',
  sparkWhite: '#fff8e2',
  emberOrange: '#e65b25',
  flameYellow: '#f7b643',

  // Nature
  bambooDark: '#162821',
  bambooMid: '#244535',
  bambooLight: '#3c6b50',
  sunsetRed: '#a82b33',
  sunsetOrange: '#db5c39',
  sunsetGold: '#f09c4d',
  toriiRed: '#a81c22',
  toriiBright: '#d42c30',
  snowShadow: '#8ea1bc',
  snowMid: '#cbd7e8',
  snowWhite: '#eef4fa',
} as const;

export const HAORI_SKINS: SkinUnlock[] = [
  { id: 'haori_indigo', type: 'haori', cost: 0, color: '#1b2238', secondary: '#111526', nameKey: 'skin.haori_indigo' },
  { id: 'haori_crimson', type: 'haori', cost: 120, color: '#6e1420', secondary: '#400a12', nameKey: 'skin.haori_crimson' },
  { id: 'haori_ivory', type: 'haori', cost: 180, color: '#c8bfa8', secondary: '#8c8470', nameKey: 'skin.haori_ivory' },
  { id: 'haori_emerald', type: 'haori', cost: 220, color: '#1a4236', secondary: '#0e2820', nameKey: 'skin.haori_emerald' },
  { id: 'haori_gold', type: 'haori', cost: 350, color: '#8f6422', secondary: '#543910', nameKey: 'skin.haori_gold' },
  { id: 'haori_obsidian', type: 'haori', cost: 450, color: '#15141a', secondary: '#0a090e', nameKey: 'skin.haori_obsidian' },
];

export const SAYA_SKINS: SkinUnlock[] = [
  { id: 'saya_lacquer', type: 'saya', cost: 0, color: '#16141c', secondary: '#cfa042', nameKey: 'skin.saya_lacquer' },
  { id: 'saya_vermilion', type: 'saya', cost: 100, color: '#8f131f', secondary: '#f6d67a', nameKey: 'skin.saya_vermilion' },
  { id: 'saya_bone', type: 'saya', cost: 160, color: '#d4ccb8', secondary: '#7c0a16', nameKey: 'skin.saya_bone' },
  { id: 'saya_dragon', type: 'saya', cost: 260, color: '#1e3a42', secondary: '#f0b956', nameKey: 'skin.saya_dragon' },
];

export const SLASH_SKINS: SkinUnlock[] = [
  { id: 'slash_silver', type: 'slash', cost: 0, color: '#b8c8dc', secondary: '#ffffff', nameKey: 'skin.slash_silver' },
  { id: 'slash_crimson', type: 'slash', cost: 150, color: '#d41b30', secondary: '#ffcbd2', nameKey: 'skin.slash_crimson' },
  { id: 'slash_gold', type: 'slash', cost: 200, color: '#e6a832', secondary: '#fff4c4', nameKey: 'skin.slash_gold' },
  { id: 'slash_sakura', type: 'slash', cost: 250, color: '#e87898', secondary: '#ffe6ee', nameKey: 'skin.slash_sakura' },
  { id: 'slash_azure', type: 'slash', cost: 300, color: '#3ea4e8', secondary: '#dcf4ff', nameKey: 'skin.slash_azure' },
];

export function buildPlayerAppearance(
  haoriId: string,
  sayaId: string,
  slashId: string,
  hasHelmet: boolean
): FighterAppearance {
  const haori = HAORI_SKINS.find((s) => s.id === haoriId) ?? HAORI_SKINS[0];
  const saya = SAYA_SKINS.find((s) => s.id === sayaId) ?? SAYA_SKINS[0];
  const slash = SLASH_SKINS.find((s) => s.id === slashId) ?? SLASH_SKINS[0];

  return {
    skin: '#d9b596',
    skinShadow: '#a67f62',
    kimono: '#202433',
    kimonoShadow: '#121520',
    haori: haori.color,
    haoriShadow: haori.secondary,
    haoriTrim: '#cfa042',
    scarf: '#a81424',
    scarfShadow: '#610913',
    obi: '#8a1724',
    armor: '#2e3446',
    armorHighlight: '#6b7894',
    saya: saya.color,
    sayaAccent: saya.secondary,
    slashColor: slash.color,
    slashCore: slash.secondary,
    headgear: hasHelmet ? 'kabuto' : 'topknot',
    hairColor: '#121218',
    hasScarf: true,
    hasRibbons: hasHelmet,
  };
}

export function buildP2Appearance(): FighterAppearance {
  return {
    skin: '#d4ad8c',
    skinShadow: '#9e7658',
    kimono: '#2b1e24',
    kimonoShadow: '#191014',
    haori: '#7c1824',
    haoriShadow: '#490c14',
    haoriTrim: '#d8c494',
    scarf: '#d8d4c8',
    scarfShadow: '#8c867a',
    obi: '#cfa042',
    armor: '#3b242a',
    armorHighlight: '#804d58',
    saya: '#24181c',
    sayaAccent: '#e6b85c',
    slashColor: '#e85a4a',
    slashCore: '#fff0d8',
    headgear: 'straw_kasa',
    hairColor: '#1a1618',
    hasScarf: true,
    hasRibbons: false,
  };
}
