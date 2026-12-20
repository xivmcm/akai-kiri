import { SaveData } from '../types';

const STORAGE_KEY = 'akai_kiri_save_v1';

export function createDefaultSave(): SaveData {
  return {
    bloodSeals: 80, // Small starter honor gift so player can explore Dojo soon
    upgrades: {
      staminaLevel: 0,
      kiRegenLevel: 0,
      shoveLevel: 0,
      footworkLevel: 0,
      startHelmet: false,
      startCuirass: false,
      startKote: false,
    },
    unlockedWeapons: ['katana'],
    equippedWeapon: 'katana',
    unlockedSkins: ['haori_indigo', 'saya_lacquer', 'slash_silver'],
    equippedHaori: 'haori_indigo',
    equippedSaya: 'saya_lacquer',
    equippedSlash: 'slash_silver',
    bestPagodaFloor: 0,
    bestHordeKills: 0,
    bestHordeCombo: 0,
    bossesDefeated: [],
    totalKills: 0,
    totalDeflects: 0,
    settings: {
      language: 'ru',
      gore: 'high',
      cinemaMode: false,
      sfxVolume: 0.72,
      musicVolume: 0.45,
      screenShake: true,
      showHitboxes: false,
      useMouseStance: true,
    },
  };
}

export class SaveSystem {
  public data: SaveData;

  constructor() {
    this.data = this.load();
  }

  public load(): SaveData {
    const def = createDefaultSave();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        ...def,
        ...parsed,
        upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
        settings: { ...def.settings, ...(parsed.settings ?? {}) },
        unlockedWeapons: Array.isArray(parsed.unlockedWeapons)
          ? parsed.unlockedWeapons
          : def.unlockedWeapons,
        unlockedSkins: Array.isArray(parsed.unlockedSkins)
          ? parsed.unlockedSkins
          : def.unlockedSkins,
        bossesDefeated: Array.isArray(parsed.bossesDefeated)
          ? parsed.bossesDefeated
          : def.bossesDefeated,
      };
    } catch {
      return def;
    }
  }

  public save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota / privacy mode failures gracefully
    }
  }

  public addBloodSeals(amount: number): void {
    if (amount <= 0) return;
    this.data.bloodSeals += Math.round(amount);
    this.save();
  }
}
