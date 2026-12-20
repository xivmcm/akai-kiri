import { WeaponId } from '../types';

export interface WeaponSpec {
  id: WeaponId;
  reach: number;             // Horizontal strike reach in internal pixels
  minRange: number;          // Optimal minimum range
  bladeLength: number;       // Visual blade length from hilt
  hiltOffset: number;        // Sprite X pivot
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
    reach: 42,
    minRange: 14,
    bladeLength: 34,
    hiltOffset: 7,
    quickWindup: 0.16,
    chargeThreshold: 0.28,
    maxWindupHold: 0.72,
    activeTime: 0.10,
    recoveryTime: 0.22,
    staminaCost: 20,
    chargedStaminaCost: 32,
    blockStaminaCost: 18,
    deflectWindowBonus: 0.015,
    armorBreakOnQuick: false,
    armorBreakOnCharged: true,
    lungeSpeed: 105,
    doubleStrike: false,
    unlockCost: 0,
    nameKey: 'weapon.katana.name',
    descKey: 'weapon.katana.desc',
  },
  odachi: {
    id: 'odachi',
    reach: 58,
    minRange: 22,
    bladeLength: 48,
    hiltOffset: 11,
    quickWindup: 0.27,
    chargeThreshold: 0.36,
    maxWindupHold: 0.85,
    activeTime: 0.13,
    recoveryTime: 0.33,
    staminaCost: 34,
    chargedStaminaCost: 48,
    blockStaminaCost: 14,
    deflectWindowBonus: -0.01,
    armorBreakOnQuick: true,
    armorBreakOnCharged: true,
    lungeSpeed: 90,
    doubleStrike: false,
    unlockCost: 180,
    nameKey: 'weapon.odachi.name',
    descKey: 'weapon.odachi.desc',
  },
  wakizashi: {
    id: 'wakizashi',
    reach: 30,
    minRange: 8,
    bladeLength: 23,
    hiltOffset: 5,
    quickWindup: 0.11,
    chargeThreshold: 0.22,
    maxWindupHold: 0.58,
    activeTime: 0.085,
    recoveryTime: 0.15,
    staminaCost: 14,
    chargedStaminaCost: 22,
    blockStaminaCost: 24,
    deflectWindowBonus: 0.02,
    armorBreakOnQuick: false,
    armorBreakOnCharged: false,
    lungeSpeed: 135,
    doubleStrike: true,
    unlockCost: 150,
    nameKey: 'weapon.wakizashi.name',
    descKey: 'weapon.wakizashi.desc',
  },
  naginata: {
    id: 'naginata',
    reach: 56,
    minRange: 26,
    bladeLength: 40,
    hiltOffset: 24,
    quickWindup: 0.19,
    chargeThreshold: 0.31,
    maxWindupHold: 0.75,
    activeTime: 0.11,
    recoveryTime: 0.25,
    staminaCost: 24,
    chargedStaminaCost: 36,
    blockStaminaCost: 20,
    deflectWindowBonus: 0,
    armorBreakOnQuick: false,
    armorBreakOnCharged: true,
    lungeSpeed: 115,
    doubleStrike: false,
    unlockCost: 220,
    nameKey: 'weapon.naginata.name',
    descKey: 'weapon.naginata.desc',
  },
};

export const WEAPON_LIST: WeaponId[] = ['katana', 'wakizashi', 'odachi', 'naginata'];
