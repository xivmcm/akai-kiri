import { WeaponId } from '../types';

export interface WeaponSpec {
  id: WeaponId;
  reach: number;             // Horizontal strike reach from fighter center in internal pixels
  minHitX: number;           // Near edge of strike hitbox
  bladeLength: number;       // Visual blade length past primary hand pivot
  hiltOffset: number;        // Sprite X pivot where primary (front) hand grips
  twoHandSpan: number;       // Distance along -weaponAngle from front hand to back hand (0 = dual wield)
  hasSaya: boolean;          // False for Naginata polearm
  backSaya: boolean;         // True for Odachi slung diagonally on back
  quickWindup: number;       // Seconds
  chargeThreshold: number;   // Hold time to become heavy/charged
  maxWindupHold: number;     // Auto-release after holding this long
  activeTime: number;        // Active hit frames in seconds
  recoveryTime: number;      // Recovery frames in seconds
  staminaCost: number;       // Quick attack stamina
  chargedStaminaCost: number;
  blockStaminaCost: number;
  deflectWindowBonus: number;// Extra seconds on deflect window
  armorBreakOnQuick: boolean;
  armorBreakOnCharged: boolean;
  lungeSpeed: number;        // Forward step velocity on strike
  doubleStrike: boolean;     // Wakizashi quick follow-up
  unlockCost: number;        // Blood Seals cost in Dojo
  nameKey: string;
  descKey: string;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  katana: {
    id: 'katana',
    reach: 44,
    minHitX: 4,
    bladeLength: 36,
    hiltOffset: 8,
    twoHandSpan: 5,
    hasSaya: true,
    backSaya: false,
    quickWindup: 0.16,
    chargeThreshold: 0.28,
    maxWindupHold: 0.72,
    activeTime: 0.11,
    recoveryTime: 0.22,
    staminaCost: 20,
    chargedStaminaCost: 32,
    blockStaminaCost: 18,
    deflectWindowBonus: 0.015,
    armorBreakOnQuick: false,
    armorBreakOnCharged: true,
    lungeSpeed: 108,
    doubleStrike: false,
    unlockCost: 0,
    nameKey: 'weapon.katana.name',
    descKey: 'weapon.katana.desc',
  },
  odachi: {
    id: 'odachi',
    reach: 60,
    minHitX: 8,
    bladeLength: 48,
    hiltOffset: 13,
    twoHandSpan: 8,
    hasSaya: true,
    backSaya: true,
    quickWindup: 0.26,
    chargeThreshold: 0.36,
    maxWindupHold: 0.85,
    activeTime: 0.135,
    recoveryTime: 0.32,
    staminaCost: 34,
    chargedStaminaCost: 48,
    blockStaminaCost: 14,
    deflectWindowBonus: -0.01,
    armorBreakOnQuick: true,
    armorBreakOnCharged: true,
    lungeSpeed: 94,
    doubleStrike: false,
    unlockCost: 180,
    nameKey: 'weapon.odachi.name',
    descKey: 'weapon.odachi.desc',
  },
  wakizashi: {
    id: 'wakizashi',
    reach: 32,
    minHitX: 2,
    bladeLength: 25,
    hiltOffset: 5,
    twoHandSpan: 0, // Dual wield! Offhand holds 2nd wakizashi
    hasSaya: true,
    backSaya: false,
    quickWindup: 0.11,
    chargeThreshold: 0.22,
    maxWindupHold: 0.58,
    activeTime: 0.09,
    recoveryTime: 0.15,
    staminaCost: 14,
    chargedStaminaCost: 22,
    blockStaminaCost: 24,
    deflectWindowBonus: 0.02,
    armorBreakOnQuick: false,
    armorBreakOnCharged: false,
    lungeSpeed: 138,
    doubleStrike: true,
    unlockCost: 150,
    nameKey: 'weapon.wakizashi.name',
    descKey: 'weapon.wakizashi.desc',
  },
  naginata: {
    id: 'naginata',
    reach: 58,
    minHitX: 12,
    bladeLength: 35,
    hiltOffset: 31,
    twoHandSpan: 13, // Wide authentic polearm grip along shaft!
    hasSaya: false,
    backSaya: false,
    quickWindup: 0.19,
    chargeThreshold: 0.31,
    maxWindupHold: 0.75,
    activeTime: 0.12,
    recoveryTime: 0.25,
    staminaCost: 24,
    chargedStaminaCost: 36,
    blockStaminaCost: 20,
    deflectWindowBonus: 0,
    armorBreakOnQuick: false,
    armorBreakOnCharged: true,
    lungeSpeed: 118,
    doubleStrike: false,
    unlockCost: 220,
    nameKey: 'weapon.naginata.name',
    descKey: 'weapon.naginata.desc',
  },
};

export const WEAPON_LIST: WeaponId[] = ['katana', 'wakizashi', 'odachi', 'naginata'];
