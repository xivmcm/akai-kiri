import { ArmorState, ScrollModifiers } from '../types';

export type ScrollRarity = 'common' | 'rare' | 'legendary';

export interface MasteryScroll {
  id: string;
  rarity: ScrollRarity;
  kanji: string;
  nameKey: string;
  descKey: string;
  apply: (mods: ScrollModifiers, armor: ArmorState) => void;
}

export const MASTERY_SCROLLS: MasteryScroll[] = [
  {
    id: 'ice_calc',
    rarity: 'rare',
    kanji: '氷',
    nameKey: 'scroll.ice_calc.name',
    descKey: 'scroll.ice_calc.desc',
    apply: (m) => { m.deflectWindowBonusMs += 40; },
  },
  {
    id: 'blood_tide',
    rarity: 'common',
    kanji: '血',
    nameKey: 'scroll.blood_tide.name',
    descKey: 'scroll.blood_tide.desc',
    apply: (m) => { m.killStaminaRestore = Math.min(1, m.killStaminaRestore + 0.5); },
  },
  {
    id: 'steel_kabuto',
    rarity: 'common',
    kanji: '兜',
    nameKey: 'scroll.steel_kabuto.name',
    descKey: 'scroll.steel_kabuto.desc',
    apply: (_m, a) => { a.high = true; },
  },
  {
    id: 'iron_do',
    rarity: 'common',
    kanji: '胴',
    nameKey: 'scroll.iron_do.name',
    descKey: 'scroll.iron_do.desc',
    apply: (_m, a) => { a.mid = true; },
  },
  {
    id: 'kote_guard',
    rarity: 'common',
    kanji: '籠',
    nameKey: 'scroll.kote_guard.name',
    descKey: 'scroll.kote_guard.desc',
    apply: (_m, a) => { a.low = true; },
  },
  {
    id: 'thunder_iai',
    rarity: 'legendary',
    kanji: '雷',
    nameKey: 'scroll.thunder_iai.name',
    descKey: 'scroll.thunder_iai.desc',
    apply: (m) => { m.iaiBreaksBlock = true; },
  },
  {
    id: 'shadow_dance',
    rarity: 'rare',
    kanji: '影',
    nameKey: 'scroll.shadow_dance.name',
    descKey: 'scroll.shadow_dance.desc',
    apply: (m) => {
      m.dodgeAfterimageCounter = true;
      m.counterDamageBoost = true;
    },
  },
  {
    id: 'undying_will',
    rarity: 'legendary',
    kanji: '魂',
    nameKey: 'scroll.undying_will.name',
    descKey: 'scroll.undying_will.desc',
    apply: (m) => { m.surviveOneLethal = true; },
  },
  {
    id: 'crimson_focus',
    rarity: 'common',
    kanji: '紅',
    nameKey: 'scroll.crimson_focus.name',
    descKey: 'scroll.crimson_focus.desc',
    apply: (m) => { m.kiGainMult += 0.35; },
  },
  {
    id: 'gale_step',
    rarity: 'common',
    kanji: '風',
    nameKey: 'scroll.gale_step.name',
    descKey: 'scroll.gale_step.desc',
    apply: (m) => {
      m.moveSpeedMult += 0.16;
      m.extraDashDistance += 28;
    },
  },
  {
    id: 'iron_lung',
    rarity: 'common',
    kanji: '山',
    nameKey: 'scroll.iron_lung.name',
    descKey: 'scroll.iron_lung.desc',
    apply: (m) => {
      m.maxStaminaBonus += 30;
      m.staminaRegenMult += 0.25;
    },
  },
  {
    id: 'razor_feint',
    rarity: 'rare',
    kanji: '幻',
    nameKey: 'scroll.razor_feint.name',
    descKey: 'scroll.razor_feint.desc',
    apply: (m) => { m.feintSpeedBonus = true; },
  },
  {
    id: 'armor_cleaver',
    rarity: 'rare',
    kanji: '破',
    nameKey: 'scroll.armor_cleaver.name',
    descKey: 'scroll.armor_cleaver.desc',
    apply: (m) => { m.chargedArmorBreak = true; },
  },
  {
    id: 'mirror_parry',
    rarity: 'rare',
    kanji: '鏡',
    nameKey: 'scroll.mirror_parry.name',
    descKey: 'scroll.mirror_parry.desc',
    apply: (m) => { m.deflectRefillsStamina = true; },
  },
  {
    id: 'crushing_deflect',
    rarity: 'rare',
    kanji: '轟',
    nameKey: 'scroll.crushing_deflect.name',
    descKey: 'scroll.crushing_deflect.desc',
    apply: (m) => { m.deflectDealsChipStagger = true; },
  },
  {
    id: 'bloodlust',
    rarity: 'rare',
    kanji: '鬼',
    nameKey: 'scroll.bloodlust.name',
    descKey: 'scroll.bloodlust.desc',
    apply: (m) => { m.bloodlustSpeedOnKill = true; },
  },
  {
    id: 'quick_draw',
    rarity: 'legendary',
    kanji: '閃',
    nameKey: 'scroll.quick_draw.name',
    descKey: 'scroll.quick_draw.desc',
    apply: (m) => { m.iaiCostReduction = Math.min(45, m.iaiCostReduction + 25); },
  },
  {
    id: 'swift_steel',
    rarity: 'common',
    kanji: '疾',
    nameKey: 'scroll.swift_steel.name',
    descKey: 'scroll.swift_steel.desc',
    apply: (m) => { m.attackSpeedMult += 0.12; },
  },
  {
    id: 'mending_lacquer',
    rarity: 'rare',
    kanji: '修',
    nameKey: 'scroll.mending_lacquer.name',
    descKey: 'scroll.mending_lacquer.desc',
    apply: (m) => { m.healArmorBetweenFloors = true; },
  },
  {
    id: 'lion_kick',
    rarity: 'common',
    kanji: '虎',
    nameKey: 'scroll.lion_kick.name',
    descKey: 'scroll.lion_kick.desc',
    apply: (m) => { m.shoveForceMult += 0.4; },
  },
];

export function rollScrollChoices(
  ownedIds: string[],
  armor: ArmorState,
  count: number = 3
): MasteryScroll[] {
  const uniqueFlags = new Set([
    'thunder_iai',
    'shadow_dance',
    'undying_will',
    'razor_feint',
    'armor_cleaver',
    'mirror_parry',
    'crushing_deflect',
    'bloodlust',
    'mending_lacquer',
  ]);

  const pool = MASTERY_SCROLLS.filter((s) => {
    if (uniqueFlags.has(s.id) && ownedIds.includes(s.id)) return false;
    if (s.id === 'steel_kabuto' && armor.high) return false;
    if (s.id === 'iron_do' && armor.mid) return false;
    if (s.id === 'kote_guard' && armor.low) return false;
    return true;
  });

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}
