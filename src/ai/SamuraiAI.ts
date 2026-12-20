import { ArchetypeId, Difficulty, FighterAction, FighterInput, Stance } from '../types';
import { Fighter } from '../combat/Fighter';
import { emptyInput } from '../engine/Input';
import { ARCHETYPES, ArchetypeSpec } from './Archetypes';
import { PatternMemory } from './PatternMemory';
import { AttackTokenManager } from './AttackTokenManager';

interface DifficultyProfile {
  reactionDelay: number;   // Human perception delay in seconds
  blockAccuracy: number;   // Probability to block matching stance
  deflectChance: number;   // Probability to time a perfect deflect
  feintRate: number;       // Multiplier on archetype feint tendency
  adaptWeight: number;     // How strongly AI uses PatternMemory
  shoveRate: number;       // Chance to shove a blocking player
  aggressionMult: number;
}

const DIFFICULTY_PROFILES: Record<Difficulty, DifficultyProfile> = {
  ronin: {
    reactionDelay: 0.30,
    blockAccuracy: 0.45,
    deflectChance: 0.05,
    feintRate: 0.15,
    adaptWeight: 0.0,
    shoveRate: 0.12,
    aggressionMult: 0.65,
  },
  samurai: {
    reactionDelay: 0.21,
    blockAccuracy: 0.72,
    deflectChance: 0.24,
    feintRate: 0.55,
    adaptWeight: 0.35,
    shoveRate: 0.36,
    aggressionMult: 0.92,
  },
  master: {
    reactionDelay: 0.145,
    blockAccuracy: 0.86,
    deflectChance: 0.48,
    feintRate: 0.88,
    adaptWeight: 0.75,
    shoveRate: 0.58,
    aggressionMult: 1.12,
  },
  kensei: {
    reactionDelay: 0.105,
    blockAccuracy: 0.94,
    deflectChance: 0.68,
    feintRate: 1.15,
    adaptWeight: 1.0,
    shoveRate: 0.75,
    aggressionMult: 1.32,
  },
};

interface PerceivedSnapshot {
  time: number;
  playerX: number;
  playerAction: FighterAction;
  playerStance: Stance;
  playerStamina: number;
  playerWindupTime: number;
}

type AIState = 'footsies' | 'pressure' | 'feinting' | 'charging' | 'defend' | 'flank' | 'retreat';

export class SamuraiAI {
  public readonly fighterId: string;
  public readonly spec: ArchetypeSpec;
  private state: AIState = 'footsies';
  private stateTimer = 0;
  private decisionCooldown = 0.2;
  private holdAttackTimer = 0;
  private plannedFeintSwitch: Stance | null = null;
  private plannedFeintCancel = false;
  private blockHoldTimer = 0;
  private smokeCooldown = 0;
  private simTime = 0;
  private perceptionQueue: PerceivedSnapshot[] = [];
  private latestPerceived: PerceivedSnapshot | null = null;

  constructor(fighterId: string, archetypeId: ArchetypeId) {
    this.fighterId = fighterId;
    this.spec = ARCHETYPES[archetypeId];
  }

  public think(
    dt: number,
    self: Fighter,
    player: Fighter,
    difficulty: Difficulty,
    memory: PatternMemory,
    tokens: AttackTokenManager,
    onSmokeBomb?: (x: number, y: number) => void
  ): FighterInput {
    const out = emptyInput();
    if (!self.isAlive || self.isEntering || !player.isAlive) return out;

    this.simTime += dt;
    this.stateTimer += dt;
    if (this.decisionCooldown > 0) this.decisionCooldown -= dt;
    if (this.smokeCooldown > 0) this.smokeCooldown -= dt;

    const prof = DIFFICULTY_PROFILES[difficulty];
    // Boss Phase 2 sharpens reaction by 18%
    const reactionDelay =
      self.isBoss && self.bossPhase >= 2 ? prof.reactionDelay * 0.82 : prof.reactionDelay;

    // 1. Enqueue true player snapshot into human perception delay buffer
    this.perceptionQueue.push({
      time: this.simTime,
      playerX: player.x,
      playerAction: player.action,
      playerStance: player.stance,
      playerStamina: player.stamina,
      playerWindupTime: player.windupHoldTime,
    });

    while (
      this.perceptionQueue.length > 1 &&
      this.simTime - this.perceptionQueue[0].time >= reactionDelay
    ) {
      this.latestPerceived = this.perceptionQueue.shift()!;
    }
    const perceived = this.latestPerceived ?? this.perceptionQueue[0];

    const dx = perceived.playerX - self.x;
    const dist = Math.abs(dx);
    const dirToPlayer = dx >= 0 ? 1 : -1;
    const hasToken = tokens.hasToken(self.id);

    // 2. Active hold-attack / feint execution
    if (self.action === 'windup') {
      this.holdAttackTimer -= dt;
      if (this.plannedFeintSwitch !== null && self.windupHoldTime > 0.09) {
        out.stanceTarget = this.plannedFeintSwitch;
        this.plannedFeintSwitch = null;
      }
      if (this.plannedFeintCancel && self.windupHoldTime > 0.11) {
        this.plannedFeintCancel = false;
        out.blockPressed = true;
        out.blockHeld = true;
        this.blockHoldTimer = 0.24;
        return out;
      }
      if (this.holdAttackTimer > 0) {
        out.attackHeld = true;
      }
      return out;
    }

    // 3. Ongoing defensive block timer
    if (this.blockHoldTimer > 0) {
      this.blockHoldTimer -= dt;
      out.blockHeld = true;
      if (perceived.playerAction === 'windup' || perceived.playerAction === 'attack') {
        out.stanceTarget = perceived.playerStance;
      }
      return out;
    }

    // 4. Reactive Defense against perceived incoming threat!
    const threatRange = player.weapon.reach + 16;
    const playerAttacking =
      perceived.playerAction === 'windup' ||
      perceived.playerAction === 'attack' ||
      perceived.playerAction === 'iai_dash';

    if (playerAttacking && dist <= threatRange && self.stamina > 12) {
      // Shove spam adaptation -> backdash!
      if (perceived.playerAction === 'shove' && prof.adaptWeight > 0.4 && Math.random() < 0.55) {
        out.moveX = -dirToPlayer;
        out.dashPressed = true;
        return out;
      }

      // Attempt block or deflect based on difficulty
      if (Math.random() < prof.blockAccuracy) {
        out.stanceTarget = perceived.playerStance;
        // Perfect deflect timing: tap block near release
        const wantDeflect = Math.random() < prof.deflectChance;
        if (wantDeflect && perceived.playerAction === 'windup' && perceived.playerWindupTime < 0.08) {
          // Wait briefly before tapping deflect
          out.moveX = 0;
          return out;
        }
        out.blockPressed = true;
        out.blockHeld = true;
        this.blockHoldTimer = wantDeflect ? 0.16 : 0.34;
        return out;
      } else if (Math.random() < 0.22 && self.stamina > 24) {
        // Dodge back
        out.moveX = -dirToPlayer;
        out.dashPressed = true;
        return out;
      }
    }

    // 5. Pattern Memory Adaptation (Master & Kensei preemptively counter player spam!)
    if (prof.adaptWeight > 0.3 && dist < threatRange + 14) {
      if (memory.isShoveSpam() && self.action === 'block') {
        out.moveX = -dirToPlayer;
        out.dashPressed = true;
        return out;
      }
      const habit = memory.getPredictedStance();
      if (habit && Math.random() < prof.adaptWeight * 0.15) {
        out.stanceTarget = habit.stance;
      }
    }

    // 6. Shinobi / Kagero Smoke Bomb Retreat when low stamina or cornered
    if (
      this.spec.usesSmokeRetreat &&
      this.smokeCooldown <= 0 &&
      self.stamina < 34 &&
      dist < 42
    ) {
      this.smokeCooldown = 6.5;
      onSmokeBomb?.(self.x, self.y - 16);
      out.moveX = -dirToPlayer;
      out.dashPressed = true;
      return out;
    }

    // 7. Boss Iaijutsu burst when Ki is full in Phase 2!
    if (
      this.spec.usesIaijutsu &&
      self.ki >= self.iaiCost &&
      dist > 34 &&
      dist < 125 &&
      hasToken &&
      Math.random() < 0.04
    ) {
      out.iaiPressed = true;
      return out;
    }

    // 8. Without Attack Token: Flank / Circle / Threaten from safe distance (NO stacking!)
    if (!hasToken) {
      const flankRange = this.spec.preferredRange + 38;
      if (dist < flankRange - 12) {
        out.moveX = -dirToPlayer;
      } else if (dist > flankRange + 24) {
        out.moveX = dirToPlayer;
      } else {
        // Guard or micro-step
        if (Math.sin(this.simTime * 2.2) > 0.4) {
          out.blockHeld = true;
        }
      }
      return out;
    }

    // 9. Punish Player Stagger / Exhaustion aggressively!
    if (
      (perceived.playerAction === 'stagger' || perceived.playerAction === 'exhausted') &&
      dist <= self.weapon.reach + 14 &&
      self.stamina >= 18
    ) {
      out.stanceTarget = this.chooseOpenStance(player);
      out.attackPressed = true;
      out.attackHeld = true;
      this.holdAttackTimer = 0.08;
      return out;
    }

    // 10. Utility Footsies & Offensive Decision Making
    const idealMin = Math.max(14, this.spec.preferredRange - 10);
    const idealMax = this.spec.preferredRange + 8;

    if (this.decisionCooldown <= 0) {
      this.decisionCooldown = 0.16 + Math.random() * 0.24;
      const utilityAggro = this.spec.aggression * prof.aggressionMult;

      // Shove if player is turtling in block!
      if (
        perceived.playerAction === 'block' &&
        dist <= 30 &&
        self.stamina > 24 &&
        Math.random() < prof.shoveRate
      ) {
        out.shovePressed = true;
        return out;
      }

      // Strike if inside weapon reach!
      if (dist <= self.weapon.reach + 4 && self.stamina >= 26 && Math.random() < utilityAggro) {
        const chosenStance = this.chooseOpenStance(player);
        out.stanceTarget = chosenStance;
        out.attackPressed = true;
        out.attackHeld = true;

        const feintProb = this.spec.feintTendency * prof.feintRate;
        if (Math.random() < feintProb) {
          // Feint: either switch stance mid-windup or cancel into guard to bait deflect!
          if (Math.random() < 0.72) {
            const altStances = ([0, 1, 2] as Stance[]).filter((s) => s !== chosenStance);
            this.plannedFeintSwitch = altStances[Math.floor(Math.random() * altStances.length)];
            this.holdAttackTimer = self.weapon.quickWindup + 0.14;
          } else {
            this.plannedFeintCancel = true;
            this.holdAttackTimer = 0.18;
          }
        } else if (Math.random() < 0.32) {
          // Charged heavy strike (breaks armor & guard!)
          this.holdAttackTimer = self.weapon.chargeThreshold + 0.06;
        } else {
          // Crisp quick strike
          this.holdAttackTimer = self.weapon.quickWindup * 0.6;
        }
        return out;
      }

      // Bait step forward / stance switch
      if (dist > idealMax && dist < idealMax + 46 && Math.random() < 0.18 && self.stamina > 45) {
        out.moveX = dirToPlayer;
        out.dashPressed = true;
        return out;
      }

      if (Math.random() < 0.35) {
        out.stanceTarget = ([0, 1, 2] as Stance[])[Math.floor(Math.random() * 3)];
      }
    }

    // Continuous spacing footsies
    if (dist > idealMax) {
      out.moveX = dirToPlayer;
    } else if (dist < idealMin) {
      out.moveX = -dirToPlayer;
    } else {
      // Subtle micro-spacing weave
      const weave = Math.sin(this.simTime * 3.1 + self.x * 0.05);
      if (weave > 0.55) out.moveX = dirToPlayer;
      else if (weave < -0.55) out.moveX = -dirToPlayer;
    }

    return out;
  }

  private chooseOpenStance(target: Fighter): Stance {
    // Prefer unarmored or non-blocked zones
    const candidates: Stance[] = [0, 1, 2];
    const unarmored = candidates.filter((s) => {
      if (s === 0) return !target.armor.high;
      if (s === 1) return !target.armor.mid;
      return !target.armor.low;
    });
    const pool = unarmored.length > 0 ? unarmored : candidates;
    const nonBlocked = pool.filter((s) => s !== target.stance);
    const finalPool = nonBlocked.length > 0 && Math.random() < 0.72 ? nonBlocked : pool;
    return finalPool[Math.floor(Math.random() * finalPool.length)];
  }
}
