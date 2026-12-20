import { ArmorState, SaveData, ScrollModifiers, WeaponId } from '../types';
import { createArmor } from '../combat/Armor';
import { defaultModifiers } from '../combat/Fighter';
import { WEAPONS } from '../combat/Weapons';
import { HAORI_SKINS, SAYA_SKINS, SLASH_SKINS } from '../render/Palette';

export const MAX_STAT_LEVEL = 5;

export function getStatUpgradeCost(currentLevel: number): number {
  return 45 + currentLevel * 55;
}

export const ARMOR_UNLOCK_COSTS = {
  helmet: 140,
  cuirass: 180,
  kote: 120,
} as const;

export function computeMetaBonuses(save: SaveData): {
  modifiers: ScrollModifiers;
  extraStamina: number;
  speedBonus: number;
  startArmor: ArmorState;
} {
  const mods = defaultModifiers();
  const u = save.upgrades;

  mods.kiGainMult += u.kiRegenLevel * 0.15;
  mods.shoveForceMult += u.shoveLevel * 0.14;
  mods.moveSpeedMult += u.footworkLevel * 0.06;

  return {
    modifiers: mods,
    extraStamina: u.staminaLevel * 12,
    speedBonus: u.footworkLevel * 4,
    startArmor: createArmor(u.startHelmet, u.startCuirass, u.startKote),
  };
}

export function buyStatUpgrade(
  save: SaveData,
  key: 'staminaLevel' | 'kiRegenLevel' | 'shoveLevel' | 'footworkLevel'
): boolean {
  const lvl = save.upgrades[key];
  if (lvl >= MAX_STAT_LEVEL) return false;
  const cost = getStatUpgradeCost(lvl);
  if (save.bloodSeals < cost) return false;
  save.bloodSeals -= cost;
  save.upgrades[key] = lvl + 1;
  return true;
}

export function buyArmorSlot(
  save: SaveData,
  slot: 'helmet' | 'cuirass' | 'kote'
): boolean {
  const prop =
    slot === 'helmet'
      ? 'startHelmet'
      : slot === 'cuirass'
        ? 'startCuirass'
        : 'startKote';
  if (save.upgrades[prop]) return false;
  const cost = ARMOR_UNLOCK_COSTS[slot];
  if (save.bloodSeals < cost) return false;
  save.bloodSeals -= cost;
  save.upgrades[prop] = true;
  return true;
}

export function buyOrEquipWeapon(save: SaveData, weaponId: WeaponId): boolean {
  if (save.unlockedWeapons.includes(weaponId)) {
    save.equippedWeapon = weaponId;
    return true;
  }
  const cost = WEAPONS[weaponId].unlockCost;
  if (save.bloodSeals < cost) return false;
  save.bloodSeals -= cost;
  save.unlockedWeapons.push(weaponId);
  save.equippedWeapon = weaponId;
  return true;
}

export function buyOrEquipSkin(save: SaveData, skinId: string): boolean {
  const all = [...HAORI_SKINS, ...SAYA_SKINS, ...SLASH_SKINS];
  const skin = all.find((s) => s.id === skinId);
  if (!skin) return false;

  if (!save.unlockedSkins.includes(skinId)) {
    if (save.bloodSeals < skin.cost) return false;
    save.bloodSeals -= skin.cost;
    save.unlockedSkins.push(skinId);
  }

  if (skin.type === 'haori') save.equippedHaori = skinId;
  else if (skin.type === 'saya') save.equippedSaya = skinId;
  else save.equippedSlash = skinId;
  return true;
}
