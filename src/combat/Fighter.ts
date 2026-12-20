import {
  ARENA_LEFT,
  ARENA_RIGHT,
  ArmorState,
  DismemberType,
  FLOOR_Y,
  FighterAction,
  FighterAppearance,
  FighterInput,
  ScrollModifiers,
  Stance,
  WeaponId,
} from '../types';
import { WEAPONS, WeaponSpec } from './Weapons';
import { createArmor } from './Armor';
import { VerletCloth } from '../render/VerletCloth';

export interface SlashArc {
  x: number;
  y: number;
  facing: 1 | -1;
  stance: Stance;
  radius: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  charged: boolean;
}

export interface PendingIaiCut {
  attackerId: string;
  targetId: string;
  timer: number;
  x: number;
  y: number;
  angle: number;
  breaksBlock: boolean;
}

export interface FighterConfig {
  id: string;
  name: string;
  isPlayer: boolean;
  team: 'player' | 'enemy';
  x: number;
  facing: 1 | -1;
  weapon: WeaponId;
  appearance: FighterAppearance;
  armor?: ArmorState;
  maxHp?: number;       // Default 1 (lethal First Cut style; bosses can have 2-3 phases/vitality)
  maxStamina?: number;
  moveSpeed?: number;
  isBoss?: boolean;
  bossTitle?: string;
}

export function defaultModifiers(): ScrollModifiers {
  return {
    deflectWindowBonusMs: 0,
    killStaminaRestore: 0,
    iaiBreaksBlock: false,
    dodgeAfterimageCounter: false,
    maxStaminaBonus: 0,
    staminaRegenMult: 1,
    kiGainMult: 1,
    shoveForceMult: 1,
    moveSpeedMult: 1,
    attackSpeedMult: 1,
    chargedArmorBreak: false,
    deflectRefillsStamina: false,
    deflectDealsChipStagger: false,
    extraDashDistance: 0,
    bloodlustSpeedOnKill: false,
    surviveOneLethal: false,
    feintSpeedBonus: false,
    counterDamageBoost: false,
    iaiCostReduction: 0,
    healArmorBetweenFloors: false,
  };
}

export class Fighter {
  public readonly id: string;
  public name: string;
  public bossTitle: string;
  public readonly isPlayer: boolean;
  public readonly team: 'player' | 'enemy';
  public readonly isBoss: boolean;

  // Spatial
  public x: number;
  public y: number = FLOOR_Y;
  public vx = 0;
  public vy = 0;
  public facing: 1 | -1;

  // Combat identity
  public weaponId: WeaponId;
  public appearance: FighterAppearance;
  public armor: ArmorState;
  public modifiers: ScrollModifiers = defaultModifiers();

  // Vitality & resources
  public hp: number;
  public maxHp: number;
  public stamina: number;
  public maxStamina: number;
  public ki = 0;
  public readonly maxKi = 100;
  public survivedLethalUsed = false;
  public bloodlustTimer = 0;
  public counterBoostTimer = 0;
  public bossPhase = 1;

  // State machine
  public action: FighterAction = 'idle';
  public actionTimer = 0;
  public actionDuration = 0;
  public stance: Stance = 1;
  public animTime = 0;
  public walkCycle = 0;

  // Attack / Windup / Feint state
  public windupHoldTime = 0;
  public isChargedAttack = false;
  public attackHitResolved = false;
  public attackHitIds = new Set<string>();
  public isRiposte = false;
  public feintCount = 0;
  public comboStep = 0; // For Dual Wakizashi quick follow-up
  public canFeintCancel = true;

  // 120ms Input Buffer for ultra-crisp responsiveness
  private bufferedAction: 'attack' | 'block' | 'dash' | 'shove' | 'iai' | null = null;
  private bufferTimer = 0;
  private bufferedMoveX = 0;

  // Block / Deflect state
  public blockTimer = 0;           // How long block has been held since press
  public deflectSuccessTimer = 0;
  public deflectCooldown = 0;

  // Dash / Dodge state
  public dashDir: 1 | -1 = 1;
  public invulnTimer = 0;

  // Shove state
  public shoveHitResolved = false;

  // Iaijutsu state
  public iaiStartX = 0;
  public iaiTargetX = 0;
  public iaiHitIds = new Set<string>();

  // Entrance state (for Entrance Director)
  public enterTargetX = 240;
  public enterSpeed = 90;
  public enterStyle: 'walk' | 'run' | 'roof_drop' | 'boss_walk' = 'walk';
  public bladeDrawn = true;

  // Visual / Death state
  public dismemberment: DismemberType = 'none';
  public deathFallAngle = 0;
  public deathFallDir: 1 | -1 = 1;
  public hitFlashTimer = 0;
  public staggerFlashTimer = 0;
  public slashArcs: SlashArc[] = [];
  public scarf: VerletCloth;
  public ribbon: VerletCloth;

  // Audio / FX event flags polled by CombatSystem/Session
  public pendingEvents: Array<
    | 'swing'
    | 'heavy_swing'
    | 'unsheathe'
    | 'dash'
    | 'shove'
    | 'iai_dash'
    | 'chiburi'
    | 'feint'
    | 'footstep'
    | 'smoke_land'
    | 'exhausted'
  > = [];

  private baseMoveSpeed: number;
  private baseMaxStamina: number;
  private footstepAccum = 0;

  constructor(cfg: FighterConfig) {
    this.id = cfg.id;
    this.name = cfg.name;
    this.bossTitle = cfg.bossTitle ?? '';
    this.isPlayer = cfg.isPlayer;
    this.team = cfg.team;
    this.isBoss = cfg.isBoss ?? false;
    this.x = cfg.x;
    this.facing = cfg.facing;
    this.weaponId = cfg.weapon;
    this.appearance = { ...cfg.appearance };
    this.armor = cfg.armor ? { ...cfg.armor } : createArmor(false, false, false);
    this.maxHp = cfg.maxHp ?? 1;
    this.hp = this.maxHp;
    this.baseMaxStamina = cfg.maxStamina ?? 100;
    this.maxStamina = this.baseMaxStamina;
    this.stamina = this.maxStamina;
    this.baseMoveSpeed = cfg.moveSpeed ?? 84;

    this.scarf = new VerletCloth(6, 3.5, this.x, this.y - 31, 65);
    this.ribbon = new VerletCloth(5, 3, this.x, this.y - 36, 55);
  }

  public get weapon(): WeaponSpec {
    return WEAPONS[this.weaponId];
  }

  public get isAlive(): boolean {
    return this.action !== 'dead';
  }

  public get isEntering(): boolean {
    return this.action === 'entering' || this.action === 'unsheathing';
  }

  public get canBeHit(): boolean {
    return this.isAlive && !this.isEntering && this.invulnTimer <= 0;
  }

  public get isInDeflectWindow(): boolean {
    if (this.action !== 'block' || this.stamina <= 0) return false;
    const baseWindow = 0.14 + this.weapon.deflectWindowBonus + this.modifiers.deflectWindowBonusMs / 1000;
    return this.blockTimer <= baseWindow;
  }

  public get iaiCost(): number {
    return Math.max(55, 100 - this.modifiers.iaiCostReduction);
  }

  public applyModifiers(mods: ScrollModifiers, extraStamina: number = 0, speedBonus: number = 0): void {
    this.modifiers = { ...mods };
    this.maxStamina = this.baseMaxStamina + mods.maxStaminaBonus + extraStamina;
    this.stamina = Math.min(this.maxStamina, this.stamina + extraStamina);
    this.baseMoveSpeed = 84 + speedBonus;
  }

  public startEntrance(
    startX: number,
    targetX: number,
    style: 'walk' | 'run' | 'roof_drop' | 'boss_walk',
    facing: 1 | -1
  ): void {
    this.x = startX;
    this.facing = facing;
    this.enterTargetX = targetX;
    this.enterStyle = style;
    this.bladeDrawn = false;
    this.action = 'entering';
    this.actionTimer = 0;

    if (style === 'roof_drop') {
      this.y = -25;
      this.vy = 20;
      this.enterSpeed = 0;
    } else if (style === 'run') {
      this.y = FLOOR_Y;
      this.enterSpeed = 165;
    } else if (style === 'boss_walk') {
      this.y = FLOOR_Y;
      this.enterSpeed = 76;
    } else {
      this.y = FLOOR_Y;
      this.enterSpeed = 115;
    }

    this.scarf.reset(this.x, this.y - 31, this.facing);
    this.ribbon.reset(this.x, this.y - 36, this.facing);
  }

  public spendStamina(amount: number): void {
    const wasExhausted = this.action === 'exhausted';
    this.stamina = Math.max(0, this.stamina - amount);
    if (this.stamina <= 0 && this.action !== 'dead' && this.action !== 'stagger') {
      this.action = 'exhausted';
      this.actionTimer = 0;
      this.actionDuration = 1.05;
      this.vx *= 0.25;
      if (!wasExhausted) this.pendingEvents.push('exhausted');
    }
  }

  public gainKi(amount: number): void {
    this.ki = Math.min(this.maxKi, this.ki + amount * this.modifiers.kiGainMult);
  }

  public enterStagger(duration: number, knockbackVx: number): void {
    if (!this.isAlive) return;
    this.action = 'stagger';
    this.actionTimer = 0;
    this.actionDuration = duration;
    this.vx = knockbackVx;
    this.staggerFlashTimer = 0.2;
    this.windupHoldTime = 0;
  }

  public triggerChiburi(): void {
    if (!this.isAlive) return;
    this.action = 'chiburi';
    this.actionTimer = 0;
    this.actionDuration = 0.9;
    this.vx = 0;
    this.pendingEvents.push('chiburi');
  }

  public die(hitDir: 1 | -1, dismember: DismemberType): void {
    this.hp = 0;
    this.action = 'dead';
    this.actionTimer = 0;
    this.dismemberment = dismember;
    this.deathFallDir = hitDir;
    this.deathFallAngle = 0;
    this.vx = hitDir * (75 + Math.random() * 40);
    this.vy = -30;
    this.hitFlashTimer = 0.16;
  }

  public update(dt: number, input: FighterInput, windX: number, worldTime: number): void {
    this.animTime += dt;
    this.actionTimer += dt;

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.staggerFlashTimer > 0) this.staggerFlashTimer = Math.max(0, this.staggerFlashTimer - dt);
    if (this.deflectSuccessTimer > 0) this.deflectSuccessTimer = Math.max(0, this.deflectSuccessTimer - dt);
    if (this.deflectCooldown > 0) this.deflectCooldown = Math.max(0, this.deflectCooldown - dt);
    if (this.bloodlustTimer > 0) this.bloodlustTimer = Math.max(0, this.bloodlustTimer - dt);
    if (this.counterBoostTimer > 0) this.counterBoostTimer = Math.max(0, this.counterBoostTimer - dt);

    // Record crisp 120ms input buffer when mid-animation
    if (this.bufferTimer > 0) {
      this.bufferTimer = Math.max(0, this.bufferTimer - dt);
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }
    if (
      this.action === 'recovery' ||
      this.action === 'deflect_pose' ||
      this.action === 'dash' ||
      this.action === 'roll' ||
      this.action === 'shove' ||
      this.action === 'attack'
    ) {
      if (input.iaiPressed) { this.bufferedAction = 'iai'; this.bufferTimer = 0.14; }
      else if (input.attackPressed) { this.bufferedAction = 'attack'; this.bufferTimer = 0.13; }
      else if (input.blockPressed) { this.bufferedAction = 'block'; this.bufferTimer = 0.12; }
      else if (input.dashPressed) { this.bufferedAction = 'dash'; this.bufferTimer = 0.12; this.bufferedMoveX = input.moveX; }
      else if (input.shovePressed) { this.bufferedAction = 'shove'; this.bufferTimer = 0.12; }
    }

    // Update slash arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].life -= dt;
      if (this.slashArcs[i].life <= 0) this.slashArcs.splice(i, 1);
    }

    // Handle Death physics
    if (this.action === 'dead') {
      this.vy += 380 * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.vx *= Math.max(0, 1 - dt * 8);
      }
      this.x = Math.max(ARENA_LEFT - 10, Math.min(ARENA_RIGHT + 10, this.x));
      this.deathFallAngle = Math.min(Math.PI * 0.48, this.deathFallAngle + dt * 5.2);
      this.updateCloth(windX, dt, worldTime);
      return;
    }

    // Handle Entrance animation
    if (this.action === 'entering') {
      this.updateEntrance(dt);
      this.updateCloth(windX, dt, worldTime);
      return;
    }

    if (this.action === 'unsheathing') {
      this.vx *= 0.85;
      if (this.actionTimer >= 0.42) {
        this.bladeDrawn = true;
        this.action = 'idle';
        this.actionTimer = 0;
      }
      this.updateCloth(windX, dt, worldTime);
      return;
    }

    if (this.action === 'chiburi') {
      this.vx *= 0.85;
      if (this.actionTimer >= this.actionDuration) {
        this.action = 'idle';
        this.actionTimer = 0;
      }
      this.updateCloth(windX, dt, worldTime);
      return;
    }

    // Stamina regeneration (when not attacking, dashing, or blocking)
    const canRegen =
      this.action === 'idle' ||
      this.action === 'walk_fwd' ||
      this.action === 'walk_back' ||
      this.action === 'exhausted';
    if (canRegen) {
      const rate = (this.action === 'exhausted' ? 32 : 26) * this.modifiers.staminaRegenMult;
      this.stamina = Math.min(this.maxStamina, this.stamina + rate * dt);
    }

    // Passive tiny Ki trickle if upgraded
    if (this.isPlayer && this.ki < this.maxKi && this.modifiers.kiGainMult > 1) {
      this.ki = Math.min(this.maxKi, this.ki + (this.modifiers.kiGainMult - 1) * 3.5 * dt);
    }

    // Stance changes (allowed in neutral, walking, blocking, and during windup for feints!)
    const canSwitchStance =
      this.action === 'idle' ||
      this.action === 'walk_fwd' ||
      this.action === 'walk_back' ||
      this.action === 'block' ||
      this.action === 'windup';

    if (canSwitchStance) {
      const oldStance = this.stance;
      if (input.stanceTarget !== null) {
        this.stance = input.stanceTarget;
      } else if (input.stanceUp && this.stance > 0) {
        this.stance = (this.stance - 1) as Stance;
      } else if (input.stanceDown && this.stance < 2) {
        this.stance = (this.stance + 1) as Stance;
      }
      if (this.action === 'windup' && oldStance !== this.stance) {
        this.feintCount++;
        this.pendingEvents.push('feint');
      }
    }

    // State-specific updates
    switch (this.action) {
      case 'idle':
      case 'walk_fwd':
      case 'walk_back':
        this.updateNeutral(dt, input);
        break;
      case 'windup':
        this.updateWindup(dt, input);
        break;
      case 'attack':
        this.updateAttack(dt);
        break;
      case 'recovery':
        this.updateRecovery(dt, input);
        break;
      case 'block':
        this.updateBlock(dt, input);
        break;
      case 'deflect_pose':
        this.vx *= Math.max(0, 1 - dt * 10);
        // Instant Post-Deflect Riposte cancel after 55ms!
        if (this.actionTimer >= 0.055) {
          if ((input.iaiPressed || this.bufferedAction === 'iai') && this.ki >= this.iaiCost) {
            this.bufferedAction = null;
            this.ki = Math.max(0, this.ki - this.iaiCost);
            this.action = 'iai_prep';
            this.actionTimer = 0;
            this.vx = 0;
            break;
          }
          if ((input.attackPressed || this.bufferedAction === 'attack') && this.stamina >= 6) {
            this.bufferedAction = null;
            this.counterBoostTimer = 0.85;
            this.startWindup(true);
            break;
          }
        }
        if (this.actionTimer >= 0.15) {
          this.action = 'idle';
          this.actionTimer = 0;
        }
        break;
      case 'dash':
      case 'roll':
        this.updateDash(dt);
        break;
      case 'shove':
        this.updateShove(dt);
        break;
      case 'stagger':
        this.vx *= Math.max(0, 1 - dt * 7);
        if (this.actionTimer >= this.actionDuration) {
          this.action = 'idle';
          this.actionTimer = 0;
        }
        break;
      case 'exhausted':
        this.vx *= Math.max(0, 1 - dt * 8);
        if (this.actionTimer >= this.actionDuration || this.stamina >= 35) {
          this.action = 'idle';
          this.actionTimer = 0;
        }
        break;
      case 'iai_prep':
        this.vx *= 0.8;
        if (this.actionTimer >= 0.14) {
          this.action = 'iai_dash';
          this.actionTimer = 0;
          this.actionDuration = 0.15;
          this.iaiStartX = this.x;
          this.iaiTargetX = Math.max(
            ARENA_LEFT + 8,
            Math.min(ARENA_RIGHT - 8, this.x + this.facing * 142)
          );
          this.iaiHitIds.clear();
          this.invulnTimer = 0.17;
          this.pendingEvents.push('iai_dash');
        }
        break;
      case 'iai_dash': {
        const t = Math.min(1, this.actionTimer / this.actionDuration);
        const eased = 1 - Math.pow(1 - t, 3);
        this.x = this.iaiStartX + (this.iaiTargetX - this.iaiStartX) * eased;
        if (this.actionTimer >= this.actionDuration) {
          this.action = 'iai_sheathe';
          this.actionTimer = 0;
          this.actionDuration = 0.36;
          this.vx = 0;
        }
        break;
      }
      case 'iai_sheathe':
        this.vx = 0;
        if (this.actionTimer >= this.actionDuration) {
          this.action = 'idle';
          this.actionTimer = 0;
        }
        break;
    }

    // Apply horizontal velocity & arena bounds (except during iai_dash which interpolates directly)
    if (this.action !== 'iai_dash') {
      this.x += this.vx * dt;
      this.x = Math.max(ARENA_LEFT, Math.min(ARENA_RIGHT, this.x));
    }

    this.y = FLOOR_Y;
    this.updateCloth(windX, dt, worldTime);
  }

  private updateEntrance(dt: number): void {
    if (this.enterStyle === 'roof_drop') {
      this.vy += 520 * dt;
      this.y += this.vy * dt;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.action = 'unsheathing';
        this.actionTimer = 0;
        this.pendingEvents.push('smoke_land');
        this.pendingEvents.push('unsheathe');
      }
      return;
    }

    const dx = this.enterTargetX - this.x;
    const dir = dx >= 0 ? 1 : -1;
    const step = this.enterSpeed * dt;
    this.walkCycle += dt * (this.enterStyle === 'run' ? 14 : 8);

    if (Math.abs(dx) <= step + 1) {
      this.x = this.enterTargetX;
      this.action = 'unsheathing';
      this.actionTimer = 0;
      this.pendingEvents.push('unsheathe');
    } else {
      this.x += dir * step;
    }
  }

  private updateNeutral(dt: number, input: FighterInput): void {
    // Consume buffered input seamlessly on first neutral frame!
    const wantIai = input.iaiPressed || this.bufferedAction === 'iai';
    const wantDash = input.dashPressed || this.bufferedAction === 'dash';
    const wantShove = input.shovePressed || this.bufferedAction === 'shove';
    const wantAttack = input.attackPressed || this.bufferedAction === 'attack';
    const wantBlock = input.blockHeld || this.bufferedAction === 'block';
    const dashMoveX = input.dashPressed ? input.moveX : this.bufferedMoveX;

    // Priority actions: Iaijutsu -> Dash -> Shove -> Attack -> Block -> Move
    if (wantIai && this.ki >= this.iaiCost) {
      this.bufferedAction = null;
      this.ki = Math.max(0, this.ki - this.iaiCost);
      this.action = 'iai_prep';
      this.actionTimer = 0;
      this.vx = 0;
      return;
    }

    if (wantDash && this.stamina >= 14) {
      this.bufferedAction = null;
      this.startDash(dashMoveX);
      return;
    }

    if (wantShove && this.stamina >= 12) {
      this.bufferedAction = null;
      this.startShove();
      return;
    }

    if (wantAttack && this.stamina >= 8) {
      this.bufferedAction = null;
      this.startWindup(false);
      return;
    }

    if (wantBlock && this.stamina > 2) {
      this.bufferedAction = null;
      this.action = 'block';
      this.actionTimer = 0;
      this.blockTimer = 0;
      this.vx *= 0.35;
      return;
    }

    // Footwork movement
    const speedMult =
      this.modifiers.moveSpeedMult * (this.bloodlustTimer > 0 ? 1.24 : 1);
    if (input.moveX !== 0) {
      const movingForward = input.moveX === this.facing;
      const spd = this.baseMoveSpeed * speedMult * (movingForward ? 1.0 : 0.78);
      this.vx = input.moveX * spd;
      this.action = movingForward ? 'walk_fwd' : 'walk_back';
      this.walkCycle += dt * (movingForward ? 10 : 8);
      this.footstepAccum += dt;
      if (this.footstepAccum >= 0.34) {
        this.footstepAccum = 0;
        this.pendingEvents.push('footstep');
      }
    } else {
      this.vx *= Math.max(0, 1 - dt * 16);
      if (Math.abs(this.vx) < 2) this.vx = 0;
      this.action = 'idle';
    }
  }

  private startWindup(riposte: boolean = false): void {
    this.action = 'windup';
    this.actionTimer = 0;
    this.windupHoldTime = 0;
    this.isChargedAttack = false;
    this.isRiposte = riposte;
    this.feintCount = 0;
    this.canFeintCancel = true;
    this.vx *= 0.3;
  }

  private updateWindup(dt: number, input: FighterInput): void {
    this.windupHoldTime += dt;
    this.vx *= Math.max(0, 1 - dt * 9);

    const speedMult =
      this.modifiers.attackSpeedMult *
      (this.bloodlustTimer > 0 ? 1.15 : 1) *
      (this.modifiers.feintSpeedBonus && this.feintCount > 0 ? 1.2 : 1) *
      (this.isRiposte ? 1.45 : 1);
    const minWindup = this.weapon.quickWindup / speedMult;
    const chargeTime = this.weapon.chargeThreshold / speedMult;

    if (this.windupHoldTime >= chargeTime) {
      this.isChargedAttack = true;
    }

    // Feint cancel into Block or Dash!
    if (this.canFeintCancel) {
      if (input.blockPressed && this.stamina >= 6) {
        this.spendStamina(5);
        this.action = 'block';
        this.actionTimer = 0;
        this.blockTimer = 0;
        this.pendingEvents.push('feint');
        return;
      }
      if (input.dashPressed && this.stamina >= 16) {
        this.pendingEvents.push('feint');
        this.startDash(input.moveX);
        return;
      }
    }

    // Release strike when button released (after minimum startup) or max hold reached
    if (
      (!input.attackHeld && this.windupHoldTime >= minWindup) ||
      this.windupHoldTime >= this.weapon.maxWindupHold
    ) {
      this.launchAttack();
    }
  }

  private launchAttack(): void {
    const cost = this.isRiposte
      ? Math.round(this.weapon.staminaCost * 0.5)
      : this.isChargedAttack
        ? this.weapon.chargedStaminaCost
        : this.weapon.staminaCost;
    this.stamina = Math.max(0, this.stamina - cost);

    const speedMult = this.modifiers.attackSpeedMult * (this.bloodlustTimer > 0 ? 1.12 : 1);
    this.action = 'attack';
    this.actionTimer = 0;
    this.actionDuration = this.weapon.activeTime / speedMult;
    this.attackHitResolved = false;
    this.attackHitIds.clear();

    const lungeBoost = this.isRiposte ? 1.25 : this.isChargedAttack ? 1.32 : 1.0;
    this.vx = this.facing * this.weapon.lungeSpeed * lungeBoost;

    this.pendingEvents.push(this.isChargedAttack ? 'heavy_swing' : 'swing');

    // Create crisp calligraphic slash arc synced to blade reach & stance
    this.slashArcs.push({
      x: this.x + this.facing * 10,
      y: this.y - (this.stance === 0 ? 29 : this.stance === 1 ? 22 : 15),
      facing: this.facing,
      stance: this.stance,
      radius: (this.weapon.reach - 4) * (this.isChargedAttack ? 1.06 : 0.98),
      color: this.isRiposte ? '#f6d67a' : this.appearance.slashColor,
      coreColor: this.appearance.slashCore,
      life: this.isChargedAttack ? 0.18 : 0.14,
      maxLife: this.isChargedAttack ? 0.18 : 0.14,
      charged: this.isChargedAttack || this.isRiposte,
    });
    this.isRiposte = false;
  }

  private updateAttack(dt: number): void {
    this.vx *= Math.max(0, 1 - dt * 11);
    if (this.actionTimer >= this.actionDuration) {
      const speedMult = this.modifiers.attackSpeedMult;
      this.action = 'recovery';
      this.actionTimer = 0;
      this.actionDuration =
        (this.weapon.recoveryTime * (this.isChargedAttack ? 1.2 : 1)) / speedMult;
      if (this.stamina <= 0) {
        this.action = 'exhausted';
        this.actionTimer = 0;
        this.actionDuration = 0.95;
      }
    }
  }

  private updateRecovery(dt: number, input: FighterInput): void {
    this.vx *= Math.max(0, 1 - dt * 12);

    // Dual Wakizashi quick chain follow-up!
    if (
      this.weapon.doubleStrike &&
      this.comboStep === 0 &&
      this.actionTimer >= this.actionDuration * 0.4 &&
      input.attackPressed &&
      this.stamina >= 12
    ) {
      this.comboStep = 1;
      this.startWindup();
      return;
    }

    // Late cancel into deflect/dash on last 25% of recovery
    if (this.actionTimer >= this.actionDuration * 0.78) {
      if (input.blockPressed && this.stamina >= 8) {
        this.action = 'block';
        this.actionTimer = 0;
        this.blockTimer = 0;
        this.comboStep = 0;
        return;
      }
    }

    if (this.actionTimer >= this.actionDuration) {
      this.action = 'idle';
      this.actionTimer = 0;
      this.comboStep = 0;
    }
  }

  private updateBlock(dt: number, input: FighterInput): void {
    this.blockTimer += dt;
    this.vx *= Math.max(0, 1 - dt * 12);

    // Subtle slow walk while guarding
    if (input.moveX !== 0) {
      this.vx = input.moveX * 26;
    }

    // Passive guard stamina drain when holding block
    if (this.blockTimer > 0.25) {
      this.stamina = Math.max(0, this.stamina - 4.5 * dt);
    }

    if (input.dashPressed && this.stamina >= 14) {
      this.startDash(input.moveX);
      return;
    }
    if (input.shovePressed && this.stamina >= 12) {
      this.startShove();
      return;
    }
    if (input.attackPressed && this.stamina >= 10) {
      this.startWindup();
      return;
    }
    if (!input.blockHeld || this.stamina <= 0) {
      this.action = 'idle';
      this.actionTimer = 0;
    }
  }

  private startDash(moveX: number): void {
    this.spendStamina(16);
    if (this.action === 'exhausted') return;
    this.dashDir = (moveX !== 0 ? (moveX > 0 ? 1 : -1) : -this.facing) as 1 | -1;
    const isForwardRoll = this.dashDir === this.facing;
    this.action = isForwardRoll ? 'roll' : 'dash';
    this.actionTimer = 0;
    this.actionDuration = isForwardRoll ? 0.24 : 0.20;
    this.invulnTimer = isForwardRoll ? 0.16 : 0.14;
    const extra = this.modifiers.extraDashDistance;
    this.vx = this.dashDir * ((isForwardRoll ? 210 : 225) + extra);
    if (this.modifiers.dodgeAfterimageCounter) {
      this.counterBoostTimer = 1.0;
    }
    this.pendingEvents.push('dash');
  }

  private updateDash(dt: number): void {
    this.vx *= Math.max(0, 1 - dt * 4.5);
    if (this.actionTimer >= this.actionDuration) {
      this.action = 'idle';
      this.actionTimer = 0;
      this.vx *= 0.25;
    }
  }

  private startShove(): void {
    this.spendStamina(14);
    if (this.action === 'exhausted') return;
    this.action = 'shove';
    this.actionTimer = 0;
    this.actionDuration = 0.26;
    this.shoveHitResolved = false;
    this.vx = this.facing * 92;
    this.pendingEvents.push('shove');
  }

  private updateShove(dt: number): void {
    this.vx *= Math.max(0, 1 - dt * 10);
    if (this.actionTimer >= this.actionDuration) {
      this.action = 'idle';
      this.actionTimer = 0;
    }
  }

  private updateCloth(windX: number, dt: number, worldTime: number): void {
    if (this.action === 'dead') {
      const deadX = this.x + this.deathFallDir * 14;
      const deadY = FLOOR_Y - 2;
      this.scarf.update(deadX, deadY, windX * 0.2, dt, worldTime);
      this.ribbon.update(deadX + this.deathFallDir * 4, deadY, windX * 0.2, dt, worldTime + 1.1);
      return;
    }
    const crouch =
      this.action === 'roll'
        ? 10
        : this.action === 'iai_prep' || this.action === 'iai_dash'
          ? 7
          : this.stance === 2
            ? 4
            : 0;
    const neckX = this.x - this.facing * 2;
    const neckY = this.y - 31 + crouch;
    const headX = this.x - this.facing * 3;
    const headY = this.y - 36 + crouch;

    // Velocity pushes cloth backward dramatically
    const effectiveWind = windX - this.vx * 0.65 - this.facing * 12;
    this.scarf.update(neckX, neckY, effectiveWind, dt, worldTime);
    this.ribbon.update(headX, headY, effectiveWind * 1.15, dt, worldTime + 1.1);
  }
}
