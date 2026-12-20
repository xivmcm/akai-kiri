export const INTERNAL_WIDTH = 480;
export const INTERNAL_HEIGHT = 270;
export const FLOOR_Y = 224;
export const ARENA_LEFT = 18;
export const ARENA_RIGHT = 462;
export const FIXED_DT = 1 / 60;

export type Language = 'ru' | 'en';
export type GoreLevel = 'high' | 'low' | 'off';

export type Stance = 0 | 1 | 2; // 0 = High (Верх), 1 = Mid (Центр), 2 = Low (Низ)

export type WeaponId = 'katana' | 'odachi' | 'wakizashi' | 'naginata';

export type ArenaId =
  | 'bamboo_sunset'
  | 'moonlit_bridge'
  | 'snowy_torii'
  | 'burning_dojo'
  | 'crimson_pagoda';

export type Difficulty = 'ronin' | 'samurai' | 'master' | 'kensei';

export type GameMode =
  | 'pagoda'
  | 'duel_ai'
  | 'duel_pvp'
  | 'horde'
  | 'boss_rush'
  | 'training';

export type ArchetypeId =
  | 'ashigaru'
  | 'ronin'
  | 'shinobi'
  | 'armored_samurai'
  | 'boss_kurogane'
  | 'boss_yukime'
  | 'boss_raijin'
  | 'boss_kagero'
  | 'boss_shuten';

export type HeadgearType = 'topknot' | 'ronin_hat' | 'kabuto' | 'shinobi_hood' | 'oni_kabuto' | 'straw_kasa' | 'horned_kabuto';

export type FighterAction =
  | 'entering'
  | 'unsheathing'
  | 'idle'
  | 'walk_fwd'
  | 'walk_back'
  | 'dash'
  | 'roll'
  | 'windup'
  | 'attack'
  | 'recovery'
  | 'block'
  | 'deflect_pose'
  | 'shove'
  | 'stagger'
  | 'exhausted'
  | 'iai_prep'
  | 'iai_dash'
  | 'iai_sheathe'
  | 'chiburi'
  | 'dead';

export type DismemberType = 'none' | 'head' | 'arm' | 'torso_cut' | 'helmet_off';

export interface ArmorState {
  high: boolean; // Kabuto helmet
  mid: boolean;  // Do cuirass
  low: boolean;  // Kote bracers/greaves
}

export interface FighterInput {
  moveX: number;         // -1, 0, 1
  stanceTarget: Stance | null;
  stanceUp: boolean;
  stanceDown: boolean;
  attackHeld: boolean;
  attackPressed: boolean;
  attackReleased: boolean;
  blockHeld: boolean;
  blockPressed: boolean;
  dashPressed: boolean;
  shovePressed: boolean;
  iaiPressed: boolean;
}

export interface FighterAppearance {
  skin: string;
  skinShadow: string;
  kimono: string;
  kimonoShadow: string;
  haori: string;
  haoriShadow: string;
  haoriTrim: string;
  scarf: string;
  scarfShadow: string;
  obi: string;
  armor: string;
  armorHighlight: string;
  saya: string;
  sayaAccent: string;
  slashColor: string;
  slashCore: string;
  headgear: HeadgearType;
  hairColor: string;
  eyeGlow?: string;
  hasScarf: boolean;
  hasRibbons: boolean;
}

export interface ScrollModifiers {
  deflectWindowBonusMs: number;
  killStaminaRestore: number;
  iaiBreaksBlock: boolean;
  dodgeAfterimageCounter: boolean;
  maxStaminaBonus: number;
  staminaRegenMult: number;
  kiGainMult: number;
  shoveForceMult: number;
  moveSpeedMult: number;
  attackSpeedMult: number;
  chargedArmorBreak: boolean;
  deflectRefillsStamina: boolean;
  deflectDealsChipStagger: boolean;
  extraDashDistance: number;
  bloodlustSpeedOnKill: boolean;
  surviveOneLethal: boolean;
  feintSpeedBonus: boolean;
  counterDamageBoost: boolean;
  iaiCostReduction: number;
  healArmorBetweenFloors: boolean;
}

export interface SkinUnlock {
  id: string;
  type: 'haori' | 'saya' | 'slash';
  cost: number;
  color: string;
  secondary: string;
  nameKey: string;
}

export interface DojoUpgrades {
  staminaLevel: number;     // 0..5
  kiRegenLevel: number;     // 0..5
  shoveLevel: number;       // 0..5
  footworkLevel: number;    // 0..5
  startHelmet: boolean;
  startCuirass: boolean;
  startKote: boolean;
}

export interface GameSettings {
  language: Language;
  gore: GoreLevel;
  cinemaMode: boolean;
  sfxVolume: number;        // 0..1
  musicVolume: number;      // 0..1
  screenShake: boolean;
  showHitboxes: boolean;    // Training & debug
  useMouseStance: boolean;
}

export interface SaveData {
  bloodSeals: number;
  upgrades: DojoUpgrades;
  unlockedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  unlockedSkins: string[];
  equippedHaori: string;
  equippedSaya: string;
  equippedSlash: string;
  bestPagodaFloor: number;
  bestHordeKills: number;
  bestHordeCombo: number;
  bossesDefeated: string[];
  totalKills: number;
  totalDeflects: number;
  settings: GameSettings;
}

export interface TrainingDummyConfig {
  behavior: 'stand' | 'block' | 'deflect' | 'attack';
  stance: Stance;
  infiniteArmor: boolean;
  autoRefillKi: boolean;
  showFrameData: boolean;
}
