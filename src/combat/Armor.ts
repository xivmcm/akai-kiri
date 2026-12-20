import { ArmorState, Stance } from '../types';

export function createArmor(high: boolean = false, mid: boolean = false, low: boolean = false): ArmorState {
  return { high, mid, low };
}

export function hasArmorAt(armor: ArmorState, stance: Stance): boolean {
  if (stance === 0) return armor.high;
  if (stance === 1) return armor.mid;
  return armor.low;
}

export function breakArmorAt(armor: ArmorState, stance: Stance): boolean {
  if (stance === 0 && armor.high) {
    armor.high = false;
    return true;
  }
  if (stance === 1 && armor.mid) {
    armor.mid = false;
    return true;
  }
  if (stance === 2 && armor.low) {
    armor.low = false;
    return true;
  }
  return false;
}

export function countArmorPieces(armor: ArmorState): number {
  return (armor.high ? 1 : 0) + (armor.mid ? 1 : 0) + (armor.low ? 1 : 0);
}
