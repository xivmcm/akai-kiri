import { ArchetypeId, Difficulty, INTERNAL_WIDTH, Language } from '../types';
import { ARCHETYPES } from './Archetypes';
import { Fighter } from '../combat/Fighter';
import { createArmor } from '../combat/Armor';

export interface EntranceSpawnRequest {
  archetype: ArchetypeId;
  side: 'left' | 'right';
  delay: number;
  targetX?: number;
  extraArmorChance?: number;
}

export class EntranceDirector {
  private queue: EntranceSpawnRequest[] = [];
  private spawnCounter = 0;

  public reset(): void {
    this.queue = [];
  }

  public enqueue(req: EntranceSpawnRequest): void {
    this.queue.push({ ...req });
  }

  public get hasPending(): boolean {
    return this.queue.length > 0;
  }

  public update(
    dt: number,
    difficulty: Difficulty,
    language: Language,
    onSpawnFighter: (fighter: Fighter, archetype: ArchetypeId) => void
  ): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      this.queue[i].delay -= dt;
      if (this.queue[i].delay <= 0) {
        const req = this.queue.splice(i, 1)[0];
        const fighter = this.createEnteringFighter(req, difficulty, language);
        onSpawnFighter(fighter, req.archetype);
      }
    }
  }

  private createEnteringFighter(
    req: EntranceSpawnRequest,
    difficulty: Difficulty,
    language: Language
  ): Fighter {
    const spec = ARCHETYPES[req.archetype];
    this.spawnCounter++;

    // Armor scales slightly on Kensei difficulty for elite enemies
    const armor = createArmor(spec.armor.high, spec.armor.mid, spec.armor.low);
    const bonusChance =
      (difficulty === 'kensei' ? 0.35 : difficulty === 'master' ? 0.15 : 0) +
      (req.extraArmorChance ?? 0);
    if (!spec.isBoss && bonusChance > 0) {
      if (!armor.mid && Math.random() < bonusChance) armor.mid = true;
      if (!armor.high && Math.random() < bonusChance * 0.5) armor.high = true;
    }

    const fromRight = req.side === 'right';
    // STRICT NO-POP-IN: Always outside visible screen bounds, snappy walk-in distance!
    const offscreenX =
      spec.enterStyle === 'roof_drop'
        ? fromRight
          ? INTERNAL_WIDTH - 48
          : 48
        : fromRight
          ? INTERNAL_WIDTH + 28
          : -28;

    const defaultTargetX = fromRight ? 335 + (this.spawnCounter % 3) * 24 : 115 - (this.spawnCounter % 3) * 20;
    const targetX = req.targetX ?? defaultTargetX;
    const facing: 1 | -1 = fromRight ? -1 : 1;

    const fighter = new Fighter({
      id: `enemy_${spec.id}_${this.spawnCounter}`,
      name: language === 'ru' ? spec.nameRu : spec.nameEn,
      bossTitle: language === 'ru' ? (spec.titleRu ?? '') : (spec.titleEn ?? ''),
      isPlayer: false,
      team: 'enemy',
      x: offscreenX,
      facing,
      weapon: spec.weapon,
      appearance: spec.appearance,
      armor,
      maxHp: spec.maxHp,
      maxStamina: spec.maxStamina,
      moveSpeed: spec.moveSpeed,
      isBoss: spec.isBoss,
    });

    const style =
      spec.enterStyle === 'walk' && difficulty === 'kensei' && Math.random() < 0.35
        ? 'run'
        : spec.enterStyle;
    fighter.startEntrance(offscreenX, targetX, style, facing);
    return fighter;
  }
}
