import {
  ArchetypeId,
  ArenaId,
  Difficulty,
  GameMode,
  INTERNAL_WIDTH,
  ScrollModifiers,
  TrainingDummyConfig,
  WeaponId,
} from '../types';
import { Camera } from '../engine/Camera';
import { BloodCanvas } from '../engine/BloodCanvas';
import { ParticleSystem } from '../engine/Particles';
import { InputManager, emptyInput } from '../engine/Input';
import { Fighter, defaultModifiers } from '../combat/Fighter';
import { CombatSystem } from '../combat/CombatSystem';
import { ArenaRenderer } from '../render/Arenas';
import { FighterRenderer } from '../render/FighterRenderer';
import { buildP2Appearance, buildPlayerAppearance, PALETTE } from '../render/Palette';
import { createArmor } from '../combat/Armor';
import { EntranceDirector } from '../ai/EntranceDirector';
import { PatternMemory } from '../ai/PatternMemory';
import { AttackTokenManager } from '../ai/AttackTokenManager';
import { SamuraiAI } from '../ai/SamuraiAI';
import { ARCHETYPES, BOSS_ORDER } from '../ai/Archetypes';
import { SaveSystem } from './SaveSystem';
import { computeMetaBonuses } from './DojoMeta';
import { MasteryScroll, rollScrollChoices } from './Scrolls';
import { HUDRenderer, HUDState } from '../ui/HUDRenderer';
import { t } from '../i18n/translations';

export interface SessionStartOptions {
  mode: GameMode;
  difficulty: Difficulty;
  arena?: ArenaId;
  duelOpponent?: ArchetypeId;
  p2Weapon?: WeaponId;
}

export interface SessionEvents {
  onSound: (sound: string) => void;
  onBossIntro: (name: string, title: string) => void;
  onShowScrollPicker: (choices: MasteryScroll[], floor: number) => void;
  onRunEnded: (summary: RunSummary) => void;
  onArenaChanged?: (arena: ArenaId) => void;
  onIntensityChanged?: (intensity: 'menu' | 'duel' | 'boss') => void;
}

export interface RunSummary {
  victory: boolean;
  mode: GameMode;
  floor: number;
  kills: number;
  maxCombo: number;
  deflects: number;
  sealsEarned: number;
}

const ALL_ARENAS: ArenaId[] = [
  'bamboo_sunset',
  'moonlit_bridge',
  'snowy_torii',
  'burning_dojo',
  'crimson_pagoda',
];

export class GameSession {
  public active = false;
  public paused = false;
  public awaitingScroll = false;

  public mode: GameMode = 'pagoda';
  public difficulty: Difficulty = 'samurai';
  public arena = new ArenaRenderer();
  public camera = new Camera();
  public blood = new BloodCanvas();
  public particles = new ParticleSystem();
  private fighterRenderer = new FighterRenderer();
  private hudRenderer = new HUDRenderer();

  private entrance = new EntranceDirector();
  private memory = new PatternMemory();
  private tokens = new AttackTokenManager();
  private aiMap = new Map<string, SamuraiAI>();
  private combat: CombatSystem;

  public player!: Fighter;
  public opponents: Fighter[] = [];

  // Mode progression state
  public floor = 1;
  public kills = 0;
  public combo = 0;
  public maxCombo = 0;
  public deflects = 0;
  public sealsEarned = 0;
  public ownedScrollIds: string[] = [];
  private runModifiers: ScrollModifiers = defaultModifiers();

  // Duel state
  public p1Rounds = 0;
  public p2Rounds = 0;
  private duelOpponentArch: ArchetypeId = 'ronin';
  private p2Weapon: WeaponId = 'katana';
  private roundResetTimer = 0;
  private roundEnding = false;

  // Boss Rush state
  public bossIndex = 0;

  // Horde state
  private hordeWaveTimer = 0;
  private hordeSpawnedTotal = 0;

  // Training Dummy config
  public trainingConfig: TrainingDummyConfig = {
    behavior: 'block',
    stance: 1,
    infiniteArmor: false,
    autoRefillKi: true,
    showFrameData: true,
  };
  private trainingAttackTimer = 0;

  // Announcements
  private announcement = '';
  private announcementSub = '';
  private announcementTimer = 0;
  private floorClearDelay = 0;
  private defeatDelay = 0;
  private worldTime = 0;

  constructor(
    private readonly saveSystem: SaveSystem,
    private readonly events: SessionEvents
  ) {
    this.arena.onLightningStrike = () => this.events.onSound('thunder');
    this.combat = new CombatSystem(this.camera, this.blood, this.particles, {
      onSound: (s) => this.events.onSound(s),
      onPlayerAttack: (stance, isShove) =>
        this.memory.recordPlayerAction(stance, isShove, this.worldTime),
      onDeflect: (defender) => {
        if (defender.isPlayer) {
          this.deflects++;
          this.saveSystem.data.totalDeflects++;
        }
      },
      onBossPhaseChange: (boss) => {
        this.showAnnouncement(
          t(this.saveSystem.data.settings.language, 'hud.boss_phase2'),
          boss.name,
          1.7
        );
        this.events.onSound('taiko');
      },
      onKill: (killer, victim, viaIai) => this.handleKill(killer, victim, viaIai),
    });
  }

  public syncSettings(): void {
    const s = this.saveSystem.data.settings;
    this.blood.goreLevel = s.gore;
    this.particles.goreLevel = s.gore;
    this.combat.goreLevel = s.gore;
    this.combat.language = s.language;
    this.combat.cinemaMode = s.cinemaMode;
    this.camera.shakeEnabled = s.screenShake;
  }

  private setArenaAndAudio(arenaId: ArenaId): void {
    this.arena.setArena(arenaId);
    this.events.onArenaChanged?.(arenaId);
  }

  public setTrainingWeapon(weaponId: WeaponId): void {
    if (!this.active || this.mode !== 'training') return;
    this.player.weaponId = weaponId;
    this.fighterRenderer.clearCache();
  }

  public start(opts: SessionStartOptions): void {
    this.syncSettings();
    this.active = true;
    this.paused = false;
    this.awaitingScroll = false;
    this.mode = opts.mode;
    this.difficulty = opts.difficulty;
    this.duelOpponentArch = opts.duelOpponent ?? 'ronin';
    this.p2Weapon = opts.p2Weapon ?? 'katana';

    this.floor = 1;
    this.kills = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.deflects = 0;
    this.sealsEarned = 0;
    this.p1Rounds = 0;
    this.p2Rounds = 0;
    this.bossIndex = 0;
    this.hordeWaveTimer = 0;
    this.hordeSpawnedTotal = 0;
    this.ownedScrollIds = [];
    this.floorClearDelay = 0;
    this.defeatDelay = 0;
    this.roundResetTimer = 0;
    this.roundEnding = false;
    this.worldTime = 0;

    // Build player with Dojo Meta Bonuses!
    const meta = computeMetaBonuses(this.saveSystem.data);
    this.runModifiers = { ...meta.modifiers };
    const save = this.saveSystem.data;

    this.player = new Fighter({
      id: 'player',
      name: save.settings.language === 'ru' ? 'Кэнсин' : 'Kenshin',
      isPlayer: true,
      team: 'player',
      x: 145,
      facing: 1,
      weapon: save.equippedWeapon,
      appearance: buildPlayerAppearance(
        save.equippedHaori,
        save.equippedSaya,
        save.equippedSlash,
        meta.startArmor.high
      ),
      armor: meta.startArmor,
      maxHp: 1,
    });
    this.player.applyModifiers(this.runModifiers, meta.extraStamina, meta.speedBonus);

    this.blood.clear();
    this.particles.clear();
    this.fighterRenderer.clearCache();
    this.camera.reset();
    this.combat.reset();
    this.entrance.reset();
    this.memory.reset();
    this.tokens.reset();
    this.aiMap.clear();
    this.opponents = [];

    if (this.mode === 'pagoda') {
      this.setupPagodaFloor(1);
    } else if (this.mode === 'duel_ai' || this.mode === 'duel_pvp') {
      this.setArenaAndAudio(opts.arena ?? 'bamboo_sunset');
      const isBossDuel = this.mode === 'duel_ai' && ARCHETYPES[this.duelOpponentArch]?.isBoss;
      this.events.onIntensityChanged?.(isBossDuel ? 'boss' : 'duel');
      this.setupDuelRound();
    } else if (this.mode === 'horde') {
      this.setArenaAndAudio(opts.arena ?? 'burning_dojo');
      this.events.onIntensityChanged?.('duel');
      this.player.x = 240;
      this.spawnHordeEnemy();
      this.showAnnouncement(t(save.settings.language, 'menu.horde').toUpperCase(), '', 1.6);
    } else if (this.mode === 'boss_rush') {
      this.events.onIntensityChanged?.('boss');
      this.setupBossRushEncounter(0);
    } else if (this.mode === 'training') {
      this.setArenaAndAudio(opts.arena ?? 'bamboo_sunset');
      this.events.onIntensityChanged?.('menu');
      this.setupTrainingDummy();
    }
  }

  public stop(): void {
    this.active = false;
    this.paused = false;
    this.awaitingScroll = false;
  }

  public pickScroll(scroll: MasteryScroll): void {
    if (!this.awaitingScroll) return;
    this.ownedScrollIds.push(scroll.id);
    scroll.apply(this.runModifiers, this.player.armor);
    const meta = computeMetaBonuses(this.saveSystem.data);
    this.player.applyModifiers(this.runModifiers, meta.extraStamina, meta.speedBonus);
    // Sync helmet headgear visual if acquired
    if (this.player.armor.high) {
      this.player.appearance.headgear = 'kabuto';
      this.player.appearance.hasRibbons = true;
    }
    this.awaitingScroll = false;
    this.floor++;
    this.setupPagodaFloor(this.floor);
  }

  private setupPagodaFloor(floorNum: number): void {
    this.blood.clear();
    this.particles.clear();
    this.combat.reset();
    this.entrance.reset();
    this.tokens.reset();
    this.aiMap.clear();
    this.opponents = [];
    this.floorClearDelay = 0;

    // Reset player position, stamina, and per-floor Undying Will
    this.player.x = 135;
    this.player.facing = 1;
    this.player.stamina = this.player.maxStamina;
    this.player.survivedLethalUsed = false;
    this.player.action = 'idle';

    // Mending Lacquer scroll repairs 1 missing armor zone between floors
    if (floorNum > 1 && this.runModifiers.healArmorBetweenFloors) {
      const missing: Array<'high' | 'mid' | 'low'> = [];
      if (!this.player.armor.high) missing.push('high');
      if (!this.player.armor.mid) missing.push('mid');
      if (!this.player.armor.low) missing.push('low');
      if (missing.length > 0) {
        const pick = missing[Math.floor(Math.random() * missing.length)];
        this.player.armor[pick] = true;
        if (pick === 'high') this.player.appearance.headgear = 'kabuto';
      }
    }

    const lang = this.saveSystem.data.settings.language;

    // Every 5th floor = Named Boss-Kensei!
    if (floorNum % 5 === 0) {
      const bossIdx = (Math.floor(floorNum / 5) - 1) % BOSS_ORDER.length;
      const bossId = BOSS_ORDER[bossIdx];
      const spec = ARCHETYPES[bossId];
      this.setArenaAndAudio(spec.bossArena ?? 'crimson_pagoda');
      this.events.onIntensityChanged?.('boss');
      this.entrance.enqueue({ archetype: bossId, side: 'right', delay: 0.45, targetX: 336 });
      this.events.onSound('taiko');
      this.events.onBossIntro(
        lang === 'ru' ? spec.nameRu : spec.nameEn,
        lang === 'ru' ? (spec.titleRu ?? '') : (spec.titleEn ?? '')
      );
      return;
    }

    // Regular floor: random arena + curated escalating enemy roster
    const arenaId = ALL_ARENAS[(floorNum - 1 + Math.floor(Math.random() * 2)) % ALL_ARENAS.length];
    this.setArenaAndAudio(arenaId);
    this.events.onIntensityChanged?.('duel');
    this.showAnnouncement(`${t(lang, 'hud.floor')} ${floorNum}`, t(lang, `arena.${arenaId}`), 1.5);

    const roster = this.buildPagodaRoster(floorNum);
    roster.forEach((arch, idx) => {
      const side: 'left' | 'right' = idx % 2 === 0 ? 'right' : 'left';
      const targetX = side === 'right' ? 330 + (idx % 2) * 30 : 62;
      this.entrance.enqueue({
        archetype: arch,
        side,
        delay: 0.25 + idx * 1.15,
        targetX,
        extraArmorChance: Math.min(0.4, floorNum * 0.03),
      });
    });
  }

  private buildPagodaRoster(floorNum: number): ArchetypeId[] {
    if (floorNum === 1) return ['ashigaru'];
    if (floorNum === 2) return ['ronin'];
    if (floorNum === 3) return ['ashigaru', 'shinobi'];
    if (floorNum === 4) return ['armored_samurai'];
    const pool: ArchetypeId[] = ['ashigaru', 'ronin', 'shinobi', 'armored_samurai'];
    const count = floorNum < 8 ? 2 : 3;
    const result: ArchetypeId[] = [];
    for (let i = 0; i < count; i++) {
      result.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    return result;
  }

  private setupDuelRound(): void {
    this.blood.clear();
    this.particles.clear();
    this.combat.reset();
    this.entrance.reset();
    this.tokens.reset();
    this.aiMap.clear();
    this.opponents = [];
    this.roundEnding = false;
    this.roundResetTimer = 0;

    const meta = computeMetaBonuses(this.saveSystem.data);
    this.player.hp = 1;
    this.player.x = 148;
    this.player.facing = 1;
    this.player.stamina = this.player.maxStamina;
    this.player.armor = { ...meta.startArmor };
    this.player.action = 'idle';
    this.player.dismemberment = 'none';

    const lang = this.saveSystem.data.settings.language;

    if (this.mode === 'duel_pvp') {
      const p2 = new Fighter({
        id: 'player2',
        name: lang === 'ru' ? 'Игрок 2' : 'Player 2',
        isPlayer: false,
        team: 'enemy',
        x: 332,
        facing: -1,
        weapon: this.p2Weapon,
        appearance: buildP2Appearance(),
        armor: { ...meta.startArmor },
        maxHp: 1,
      });
      this.opponents.push(p2);
    } else {
      this.entrance.enqueue({
        archetype: this.duelOpponentArch,
        side: 'right',
        delay: 0.2,
        targetX: 332,
      });
    }

    const roundNum = this.p1Rounds + this.p2Rounds + 1;
    this.showAnnouncement(
      `${t(lang, 'duel.round')} ${roundNum}`,
      t(lang, 'duel.fight'),
      1.35
    );
    this.events.onSound('taiko');
  }

  private setupBossRushEncounter(index: number): void {
    this.bossIndex = index;
    this.blood.clear();
    this.particles.clear();
    this.combat.reset();
    this.entrance.reset();
    this.tokens.reset();
    this.aiMap.clear();
    this.opponents = [];
    this.floorClearDelay = 0;

    const meta = computeMetaBonuses(this.saveSystem.data);
    this.player.x = 138;
    this.player.facing = 1;
    this.player.hp = 1;
    this.player.stamina = this.player.maxStamina;
    this.player.armor = { ...meta.startArmor };
    this.player.action = 'idle';

    const bossId = BOSS_ORDER[index];
    const spec = ARCHETYPES[bossId];
    const lang = this.saveSystem.data.settings.language;
    this.setArenaAndAudio(spec.bossArena ?? 'crimson_pagoda');
    this.events.onIntensityChanged?.('boss');
    this.entrance.enqueue({ archetype: bossId, side: 'right', delay: 0.45, targetX: 336 });
    this.events.onSound('taiko');
    this.events.onBossIntro(
      lang === 'ru' ? spec.nameRu : spec.nameEn,
      lang === 'ru' ? (spec.titleRu ?? '') : (spec.titleEn ?? '')
    );
  }

  private spawnHordeEnemy(): void {
    this.hordeSpawnedTotal++;
    const pool: ArchetypeId[] =
      this.kills < 3
        ? ['ashigaru', 'ronin']
        : this.kills < 8
          ? ['ashigaru', 'ronin', 'shinobi']
          : ['ashigaru', 'ronin', 'shinobi', 'armored_samurai'];
    const arch = pool[Math.floor(Math.random() * pool.length)];
    const side: 'left' | 'right' = this.hordeSpawnedTotal % 2 === 0 ? 'left' : 'right';
    const targetX = side === 'right' ? 350 : 110;
    this.entrance.enqueue({ archetype: arch, side, delay: 0.25, targetX });
  }

  private setupTrainingDummy(): void {
    this.opponents = [];
    const lang = this.saveSystem.data.settings.language;
    const dummy = new Fighter({
      id: 'dummy',
      name: lang === 'ru' ? 'Манекен' : 'Dummy',
      isPlayer: false,
      team: 'enemy',
      x: 310,
      facing: -1,
      weapon: 'katana',
      appearance: buildP2Appearance(),
      armor: createArmor(
        this.trainingConfig.infiniteArmor,
        this.trainingConfig.infiniteArmor,
        this.trainingConfig.infiniteArmor
      ),
      maxHp: 999,
    });
    this.opponents.push(dummy);
  }

  private handleKill(killer: Fighter, victim: Fighter, viaIai: boolean): void {
    if (this.mode === 'training') {
      // Auto-revive dummy smoothly after short pause
      setTimeout(() => {
        if (this.active && this.mode === 'training') {
          this.setupTrainingDummy();
        }
      }, 900);
      return;
    }

    if (killer.isPlayer) {
      this.kills++;
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.saveSystem.data.totalKills++;

      const spec = Object.values(ARCHETYPES).find(
        (a) => a.nameRu === victim.name || a.nameEn === victim.name
      );
      const baseSeals = spec ? spec.sealReward : 15;
      const bonus = viaIai ? 8 : 0;
      this.sealsEarned += baseSeals + bonus;
      this.saveSystem.addBloodSeals(baseSeals + bonus);

      if (spec?.isBoss && !this.saveSystem.data.bossesDefeated.includes(spec.id)) {
        this.saveSystem.data.bossesDefeated.push(spec.id);
        this.saveSystem.save();
      }
      tokensReleaseSafe(this.tokens, victim.id);
    }

    // Handle mode-specific win/loss transitions
    if (this.mode === 'duel_ai' || this.mode === 'duel_pvp') {
      this.roundEnding = true;
      this.roundResetTimer = 1.65;
      const lang = this.saveSystem.data.settings.language;
      if (killer.isPlayer) {
        this.p1Rounds++;
        this.showAnnouncement(t(lang, 'duel.p1_wins_round'), '', 1.4);
        setTimeout(() => {
          if (this.player.isAlive) this.player.triggerChiburi();
        }, 300);
      } else {
        this.p2Rounds++;
        this.showAnnouncement(t(lang, 'duel.p2_wins_round'), '', 1.4);
      }
      return;
    }

    if (!victim.isPlayer) {
      // Check if all enemies on floor / boss cleared
      const anyAlive = this.opponents.some((o) => o.isAlive);
      if (!anyAlive && !this.entrance.hasPending) {
        if (this.mode === 'pagoda' || this.mode === 'boss_rush') {
          this.floorClearDelay = 1.35;
          setTimeout(() => {
            if (this.player.isAlive) this.player.triggerChiburi();
          }, 300);
        }
      }
    } else {
      // Player died!
      this.defeatDelay = 1.4;
      this.combo = 0;
    }
  }

  public update(dt: number, input: InputManager): void {
    if (!this.active || this.paused || this.awaitingScroll) return;

    const frozen = this.camera.update(dt);
    this.arena.update(dt);
    if (this.announcementTimer > 0) {
      this.announcementTimer = Math.max(0, this.announcementTimer - dt);
    }
    if (frozen) return;

    const simDt = dt * this.camera.slowMoScale;
    this.worldTime += simDt;

    // 1. Entrance Director spawns enemies off-screen
    this.entrance.update(simDt, this.difficulty, this.saveSystem.data.settings.language, (f, arch) => {
      this.opponents.push(f);
      this.aiMap.set(f.id, new SamuraiAI(f.id, arch));
    });

    // 2. Horde wave director
    if (this.mode === 'horde' && this.player.isAlive) {
      const livingCount = this.opponents.filter((o) => o.isAlive).length;
      const desiredActive = this.kills < 4 ? 1 : this.kills < 10 ? 2 : 3;
      this.hordeWaveTimer -= simDt;
      if (livingCount < desiredActive && !this.entrance.hasPending && this.hordeWaveTimer <= 0) {
        this.spawnHordeEnemy();
        this.hordeWaveTimer = 1.4;
      }
      // Trim old dead corpses beyond 8 so performance stays 60+ FPS forever
      const dead = this.opponents.filter((o) => !o.isAlive);
      if (dead.length > 8) {
        const oldest = dead[0];
        this.opponents = this.opponents.filter((o) => o.id !== oldest.id);
      }
    }

    // 3. Training mode refills
    if (this.mode === 'training') {
      if (this.trainingConfig.autoRefillKi) {
        this.player.ki = this.player.maxKi;
      }
      const dummy = this.opponents[0];
      if (dummy && dummy.isAlive) {
        dummy.hp = 999;
        if (this.trainingConfig.infiniteArmor) {
          dummy.armor.high = true;
          dummy.armor.mid = true;
          dummy.armor.low = true;
        }
      }
    }

    // 4. Update Attack Tokens for 1v2+ fairness
    const livingOpponents = this.opponents.filter((o) => o.isAlive);
    if (this.mode !== 'duel_pvp' && this.mode !== 'training') {
      this.tokens.update(simDt, livingOpponents, this.player, this.difficulty);
    }

    // 5. Update Player 1
    const p1In = input.getP1Input(this.mode !== 'duel_pvp');
    this.player.update(simDt, p1In, this.arena.windX, this.worldTime);

    // 6. Update Opponents (AI, P2, or Training Dummy)
    for (const opp of this.opponents) {
      let oppIn = emptyInput();
      if (opp.isAlive) {
        if (this.mode === 'duel_pvp') {
          oppIn = input.getP2Input();
        } else if (this.mode === 'training') {
          oppIn = this.computeTrainingDummyInput(simDt, opp);
        } else {
          const ai = this.aiMap.get(opp.id);
          if (ai) {
            oppIn = ai.think(
              simDt,
              opp,
              this.player,
              this.difficulty,
              this.memory,
              this.tokens,
              (sx, sy) => {
                this.particles.spawnSmokeBurst(sx, sy, 18, PALETTE.mistAsh);
                this.events.onSound('smoke');
              }
            );
          }
        }
      }
      opp.update(simDt, oppIn, this.arena.windX, this.worldTime);
    }

    // 7. Combat, Blood & Particles
    this.combat.update(simDt, [this.player, ...this.opponents]);
    this.blood.update(simDt);
    this.particles.update(
      simDt,
      (x, y) => this.blood.spawnSpray(x, y, 0, 0.12, false),
      () => this.events.onSound('weapon_drop')
    );

    // 8. Dynamic Camera Tracking
    if (livingOpponents.length > 0) {
      let focusX = this.player.x;
      for (const e of livingOpponents) {
        focusX += Math.max(0, Math.min(INTERNAL_WIDTH, e.x));
      }
      focusX /= livingOpponents.length + 1;
      const maxDist = Math.max(...livingOpponents.map((e) => Math.abs(e.x - this.player.x)));
      const zoom =
        livingOpponents.length > 1
          ? 1.03
          : Math.max(1.0, Math.min(1.2, 1.24 - maxDist / 440));
      this.camera.focusOn(focusX, 145, zoom);
    } else {
      this.camera.focusOn(this.player.x, 145, 1.1);
    }

    // 9. Handle Delayed Transitions (Duel Rounds / Floor Cleared / Defeat)
    if (this.roundEnding) {
      this.roundResetTimer -= dt;
      if (this.roundResetTimer <= 0) {
        if (this.p1Rounds >= 3 || this.p2Rounds >= 3) {
          this.finishRun(this.p1Rounds >= 3);
        } else {
          this.setupDuelRound();
        }
      }
    }

    if (this.floorClearDelay > 0) {
      this.floorClearDelay -= dt;
      if (this.floorClearDelay <= 0) {
        if (this.mode === 'pagoda') {
          if (this.floor > this.saveSystem.data.bestPagodaFloor) {
            this.saveSystem.data.bestPagodaFloor = this.floor;
            this.saveSystem.save();
          }
          // Floor bonus seals
          const floorBonus = 10 + this.floor * 4;
          this.sealsEarned += floorBonus;
          this.saveSystem.addBloodSeals(floorBonus);

          this.awaitingScroll = true;
          const choices = rollScrollChoices(this.ownedScrollIds, this.player.armor, 3);
          this.events.onShowScrollPicker(choices, this.floor);
        } else if (this.mode === 'boss_rush') {
          if (this.bossIndex + 1 < BOSS_ORDER.length) {
            this.setupBossRushEncounter(this.bossIndex + 1);
          } else {
            // Defeated all 5 masters!
            this.sealsEarned += 200;
            this.saveSystem.addBloodSeals(200);
            this.finishRun(true);
          }
        }
      }
    }

    if (this.defeatDelay > 0) {
      this.defeatDelay -= dt;
      if (this.defeatDelay <= 0) {
        this.finishRun(false);
      }
    }
  }

  private computeTrainingDummyInput(dt: number, dummy: Fighter): ReturnType<typeof emptyInput> {
    const out = emptyInput();
    out.stanceTarget = this.trainingConfig.stance;

    if (this.trainingConfig.behavior === 'block') {
      out.blockHeld = true;
      if (this.player.action === 'windup' || this.player.action === 'attack') {
        out.stanceTarget = this.player.stance;
      }
    } else if (this.trainingConfig.behavior === 'deflect') {
      if (this.player.action === 'windup' && this.player.windupHoldTime > 0.11) {
        out.stanceTarget = this.player.stance;
        out.blockPressed = true;
        out.blockHeld = true;
      }
    } else if (this.trainingConfig.behavior === 'attack') {
      this.trainingAttackTimer -= dt;
      const dist = Math.abs(this.player.x - dummy.x);
      if (dist > 44) {
        out.moveX = this.player.x > dummy.x ? 1 : -1;
      } else if (this.trainingAttackTimer <= 0) {
        this.trainingAttackTimer = 1.6;
        out.attackPressed = true;
        out.attackHeld = true;
      }
    }
    return out;
  }

  private finishRun(victory: boolean): void {
    const data = this.saveSystem.data;
    if (this.mode === 'pagoda' && this.floor > data.bestPagodaFloor) {
      data.bestPagodaFloor = this.floor;
    }
    if (this.mode === 'horde') {
      if (this.kills > data.bestHordeKills) data.bestHordeKills = this.kills;
      if (this.maxCombo > data.bestHordeCombo) data.bestHordeCombo = this.maxCombo;
    }
    this.saveSystem.save();

    this.active = false;
    this.events.onRunEnded({
      victory,
      mode: this.mode,
      floor: this.floor,
      kills: this.kills,
      maxCombo: this.maxCombo,
      deflects: this.deflects,
      sealsEarned: this.sealsEarned,
    });
  }

  private showAnnouncement(main: string, sub: string, duration: number): void {
    this.announcement = main;
    this.announcementSub = sub;
    this.announcementTimer = duration;
  }

  public renderWorld(ctx: CanvasRenderingContext2D): void {
    this.arena.renderBackground(ctx, this.camera.renderX);
    this.blood.render(ctx);

    const settings = this.saveSystem.data.settings;
    const showStance = !settings.cinemaMode;
    const showHitboxes =
      settings.showHitboxes ||
      (this.mode === 'training' && this.trainingConfig.showFrameData);

    // Dead bodies drawn behind living fighters
    for (const opp of this.opponents) {
      if (!opp.isAlive) this.fighterRenderer.render(ctx, opp, false, false);
    }
    for (const opp of this.opponents) {
      if (opp.isAlive) this.fighterRenderer.render(ctx, opp, showStance, showHitboxes);
    }
    this.fighterRenderer.render(ctx, this.player, showStance, showHitboxes);

    this.particles.render(ctx);
    this.arena.renderForeground(ctx, this.camera.renderX);
  }

  public renderHUD(ctx: CanvasRenderingContext2D, fps: number): void {
    const settings = this.saveSystem.data.settings;
    const state: HUDState = {
      mode: this.mode,
      language: settings.language,
      cinemaMode: settings.cinemaMode,
      showFrameData: this.trainingConfig.showFrameData,
      fps,
      floor: this.floor,
      kills: this.kills,
      combo: this.combo,
      sealsEarned: this.sealsEarned,
      p1Rounds: this.p1Rounds,
      p2Rounds: this.p2Rounds,
      bossIndex: this.bossIndex,
      bossTotal: BOSS_ORDER.length,
      announcement: this.announcement,
      announcementSub: this.announcementSub,
      announcementTimer: this.announcementTimer,
    };
    this.hudRenderer.render(ctx, this.player, this.opponents, state, this.worldTime);
  }
}

function tokensReleaseSafe(tokens: AttackTokenManager, id: string): void {
  tokens.releaseToken(id);
}
