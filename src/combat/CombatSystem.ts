import { DismemberType, FLOOR_Y, GoreLevel, Language, Stance } from '../types';
import { Fighter, PendingIaiCut } from './Fighter';
import { breakArmorAt, hasArmorAt } from './Armor';
import { getAttackHitbox, getFighterHurtbox, getShoveHitbox, rectsIntersect } from './Hitbox';
import { Camera } from '../engine/Camera';
import { BloodCanvas } from '../engine/BloodCanvas';
import { ParticleSystem } from '../engine/Particles';
import { PALETTE } from '../render/Palette';

export interface CombatCallbacks {
  onSound?: (sound: string) => void;
  onKill?: (killer: Fighter, victim: Fighter, viaIai: boolean) => void;
  onDeflect?: (defender: Fighter, attacker: Fighter) => void;
  onPlayerAttack?: (stance: Stance, isShove: boolean) => void;
  onBossPhaseChange?: (boss: Fighter) => void;
}

export class CombatSystem {
  public pendingIaiCuts: PendingIaiCut[] = [];
  public goreLevel: GoreLevel = 'high';
  public language: Language = 'ru';
  public cinemaMode = false;

  constructor(
    private readonly camera: Camera,
    private readonly blood: BloodCanvas,
    private readonly particles: ParticleSystem,
    private readonly callbacks: CombatCallbacks = {}
  ) {}

  public reset(): void {
    this.pendingIaiCuts = [];
  }

  private callout(x: number, y: number, ru: string, en: string, color: string): void {
    if (this.cinemaMode) return;
    this.particles.spawnCallout(x, y, this.language === 'ru' ? ru : en, color);
  }

  public update(dt: number, fighters: Fighter[]): void {
    // 1. Drain fighter sound / particle events (with weapon-specific swing acoustics!)
    for (const f of fighters) {
      while (f.pendingEvents.length > 0) {
        const ev = f.pendingEvents.shift()!;
        switch (ev) {
          case 'swing':
            this.callbacks.onSound?.(`swing_${f.weaponId}`);
            if (f.isPlayer) this.callbacks.onPlayerAttack?.(f.stance, false);
            break;
          case 'heavy_swing':
            this.callbacks.onSound?.(`heavy_${f.weaponId}`);
            if (f.isPlayer) this.callbacks.onPlayerAttack?.(f.stance, false);
            break;
          case 'unsheathe':
            this.callbacks.onSound?.(f.weaponId === 'naginata' ? 'swing_naginata' : 'unsheathe');
            break;
          case 'dash':
            this.callbacks.onSound?.('dash');
            this.particles.spawnFootDust(f.x, f.dashDir, 6);
            break;
          case 'shove':
            this.callbacks.onSound?.('shove_whiff');
            if (f.isPlayer) this.callbacks.onPlayerAttack?.(f.stance, true);
            break;
          case 'iai_dash':
            this.callbacks.onSound?.('iai_dash');
            this.camera.addShake(0.26);
            this.particles.spawnFootDust(f.x, f.facing, 11);
            this.particles.spawnShockwave(f.x, f.y - 18, 22, PALETTE.crimsonGlow, 0.22);
            break;
          case 'chiburi':
            this.callbacks.onSound?.('chiburi');
            this.blood.spawnSpray(f.x + f.facing * 14, f.y - 22, f.facing, 0.28, false);
            break;
          case 'feint':
            this.callbacks.onSound?.('feint');
            break;
          case 'footstep':
            this.callbacks.onSound?.('footstep');
            break;
          case 'smoke_land':
            this.callbacks.onSound?.('smoke');
            this.particles.spawnSmokeBurst(f.x, f.y - 12, 18, PALETTE.mistAsh);
            break;
          case 'exhausted':
            this.callbacks.onSound?.('exhausted');
            break;
        }
      }

      // Afterimages during roll / dash / iai_dash
      if (
        (f.action === 'iai_dash' ||
          ((f.action === 'dash' || f.action === 'roll') && f.modifiers.dodgeAfterimageCounter)) &&
        Math.random() < 0.72
      ) {
        const col = f.action === 'iai_dash' ? PALETTE.crimsonGlow : f.appearance.slashColor;
        this.particles.spawnAfterimage(f.x, f.y, f.facing, col, f.action === 'roll' ? 10 : 4);
      }
    }

    // 2. Soft body separation between living fighters
    for (let i = 0; i < fighters.length; i++) {
      const a = fighters[i];
      if (!a.isAlive || a.isEntering || a.action === 'iai_dash' || a.action === 'roll') continue;
      for (let j = i + 1; j < fighters.length; j++) {
        const b = fighters[j];
        if (!b.isAlive || b.isEntering || b.action === 'iai_dash' || b.action === 'roll') continue;

        const minSep = a.team === b.team ? 22 : 16;
        const dx = b.x - a.x;
        const dist = Math.abs(dx);
        if (dist < minSep) {
          const push = (minSep - dist) * 0.5;
          const dir = dx >= 0 ? 1 : -1;
          a.x -= dir * push;
          b.x += dir * push;
        }
      }
    }

    // 3. Auto-face nearest opponent when in neutral
    for (const f of fighters) {
      if (
        !f.isAlive ||
        f.isEntering ||
        f.action === 'attack' ||
        f.action === 'dash' ||
        f.action === 'roll' ||
        f.action === 'iai_dash' ||
        f.action === 'iai_sheathe' ||
        f.action === 'shove'
      ) {
        continue;
      }
      const target = this.findNearestOpponent(f, fighters);
      if (target) {
        f.facing = target.x >= f.x ? 1 : -1;
      }
    }

    // 4. Resolve Iaijutsu pass-through marks
    for (const attacker of fighters) {
      if (attacker.action !== 'iai_dash') continue;
      for (const target of fighters) {
        if (target.team === attacker.team || !target.canBeHit) continue;
        if (attacker.iaiHitIds.has(target.id)) continue;

        const minX = Math.min(attacker.iaiStartX, attacker.x) - 10;
        const maxX = Math.max(attacker.iaiStartX, attacker.x) + 10;
        if (target.x >= minX && target.x <= maxX) {
          attacker.iaiHitIds.add(target.id);
          if (target.action !== 'shove') {
            target.enterStagger(0.45, 0);
          }
          this.pendingIaiCuts.push({
            attackerId: attacker.id,
            targetId: target.id,
            timer: 0.4,
            x: target.x,
            y: target.y - 22,
            angle: -0.25 + (Math.random() - 0.5) * 0.35,
            breaksBlock: attacker.modifiers.iaiBreaksBlock,
          });
          this.particles.spawnIaiSlashLine(target.x, target.y - 22, -0.18, 56, PALETTE.crimsonGlow);
        }
      }
    }

    // 5. Resolve delayed Iaijutsu cuts
    for (let i = this.pendingIaiCuts.length - 1; i >= 0; i--) {
      const cut = this.pendingIaiCuts[i];
      cut.timer -= dt;
      if (cut.timer <= 0) {
        this.pendingIaiCuts.splice(i, 1);
        const attacker = fighters.find((f) => f.id === cut.attackerId);
        const target = fighters.find((f) => f.id === cut.targetId);
        if (attacker && target && target.isAlive) {
          this.resolveIaiCut(attacker, target, cut);
        }
      }
    }

    // 6. Resolve Shoves using shared exact Shove Hitbox!
    for (const attacker of fighters) {
      if (attacker.shoveHitResolved) continue;
      const shoveBox = getShoveHitbox(attacker);
      if (!shoveBox) continue;

      for (const target of fighters) {
        if (target.team === attacker.team || !target.canBeHit) continue;
        const hurtBox = getFighterHurtbox(target);
        if (!rectsIntersect(shoveBox, hurtBox)) continue;

        attacker.shoveHitResolved = true;
        const brokeGuard = target.action === 'block';
        const force = 132 * attacker.modifiers.shoveForceMult;
        const staggerDur = brokeGuard ? 0.68 : 0.45;
        target.enterStagger(staggerDur, attacker.facing * force);
        target.spendStamina(brokeGuard ? 28 : 18);

        this.callbacks.onSound?.(brokeGuard ? 'guard_break' : 'shove_hit');
        this.camera.addShake(brokeGuard ? 0.38 : 0.26);
        this.camera.triggerHitStop(brokeGuard ? 0.075 : 0.055);
        this.particles.spawnFootDust(target.x, -attacker.facing, 8);
        if (brokeGuard) {
          this.particles.spawnShockwave(target.x, target.y - 24, 24, PALETTE.emberOrange, 0.24);
          this.callout(target.x, target.y - 44, 'ПРОБИТИЕ!', 'GUARD BREAK!', PALETTE.goldBright);
        }
        break;
      }
    }

    // 7. Resolve Active Swept Blade Strikes (EXACT AABB intersection + Multi-Target Cleave!)
    for (const attacker of fighters) {
      const atkBox = getAttackHitbox(attacker);
      if (!atkBox) continue;

      for (const target of fighters) {
        if (target.team === attacker.team || !target.canBeHit) continue;
        if (attacker.attackHitIds.has(target.id)) continue;

        const hurtBox = getFighterHurtbox(target);
        if (!rectsIntersect(atkBox, hurtBox)) continue;

        attacker.attackHitIds.add(target.id);
        attacker.attackHitResolved = true;
        const stopped = this.resolveStrike(attacker, target);
        // If deflected, blocked, or clashed, the blade stops immediately (cannot cleave past steel!)
        if (stopped) break;
      }
    }
  }

  private resolveIaiCut(attacker: Fighter, target: Fighter, cut: PendingIaiCut): void {
    this.callbacks.onSound?.('iai_cut');
    this.particles.spawnIaiSlashLine(target.x, target.y - 24, cut.angle, 95, PALETTE.sparkWhite);
    this.particles.spawnIaiSlashLine(target.x, target.y - 22, cut.angle, 115, PALETTE.crimsonGlow);
    this.particles.spawnShockwave(target.x, target.y - 22, 34, PALETTE.crimsonGlow, 0.28);
    this.callout(target.x, target.y - 46, 'АЛЫЙ РАЗРЕЗ!', 'AKAI KIRI!', PALETTE.crimsonGlow);

    if (target.action === 'block' && !cut.breaksBlock) {
      target.spendStamina(45);
      target.enterStagger(0.48, attacker.facing * 95);
      this.particles.spawnDeflectSparks(target.x, target.y - 22, true);
      this.camera.triggerHitStop(0.085);
      this.camera.addShake(0.45);
      return;
    }

    if (target.armor.mid && !cut.breaksBlock) {
      target.armor.mid = false;
      this.particles.spawnArmorShatter(
        target.x,
        target.y - 22,
        attacker.facing,
        target.appearance.armor,
        target.appearance.armorHighlight
      );
      this.callbacks.onSound?.('armor_break');
      this.camera.triggerHitStop(0.09);
      this.camera.addShake(0.5);
      target.enterStagger(0.52, attacker.facing * 80);
      return;
    }

    this.applyLethalHit(attacker, target, 1, true);
  }

  /**
   * Returns true if the blade momentum was stopped (clash / deflect / block / armor).
   * Returns false if the blade cleaved cleanly through flesh so it can cleave a second overlapping foe!
   */
  private resolveStrike(attacker: Fighter, target: Fighter): boolean {
    const contactX = (attacker.x + target.x) * 0.5;
    const contactY =
      FLOOR_Y - (attacker.stance === 0 ? 31 : attacker.stance === 1 ? 22 : 13);

    // A) Blade Clash if target is also mid-attack on matching stance!
    if (
      target.action === 'attack' &&
      !target.attackHitIds.has(attacker.id) &&
      target.stance === attacker.stance &&
      target.facing !== attacker.facing
    ) {
      target.attackHitIds.add(attacker.id);
      target.attackHitResolved = true;
      attacker.vx = -attacker.facing * 92;
      target.vx = -target.facing * 92;
      attacker.action = 'recovery';
      attacker.actionTimer = 0;
      attacker.actionDuration = 0.24;
      target.action = 'recovery';
      target.actionTimer = 0;
      target.actionDuration = 0.24;
      this.particles.spawnDeflectSparks(contactX, contactY, true);
      this.particles.spawnShockwave(contactX, contactY, 28, PALETTE.sparkWhite, 0.25);
      this.callout(contactX, contactY - 18, 'КЛИНКИ!', 'CLASH!', PALETTE.sparkWhite);
      this.callbacks.onSound?.('clash');
      this.camera.triggerHitStop(0.09);
      this.camera.addShake(0.42);
      return true;
    }

    // B) Target Blocking / Perfect Deflect
    const facingAttacker = target.facing !== attacker.facing;
    if (target.action === 'block' && facingAttacker) {
      const stanceDiff = Math.abs(target.stance - attacker.stance);
      const exactMatch = stanceDiff === 0;
      const adjacentMatch = stanceDiff === 1;

      if (exactMatch && target.isInDeflectWindow) {
        // PERFECT DEFLECT!
        target.deflectSuccessTimer = 0.26;
        target.action = 'deflect_pose';
        target.actionTimer = 0;
        target.gainKi(34);
        if (target.modifiers.deflectRefillsStamina) {
          target.stamina = Math.min(target.maxStamina, target.stamina + 35);
        }

        const staggerDuration = target.modifiers.deflectDealsChipStagger ? 0.74 : 0.58;
        attacker.enterStagger(staggerDuration, -attacker.facing * 108);

        this.particles.spawnDeflectSparks(contactX, contactY, true);
        this.callout(target.x, target.y - 45, 'ПАРИРОВАНИЕ!', 'DEFLECT!', PALETTE.goldBright);
        this.callbacks.onSound?.('deflect');
        this.callbacks.onDeflect?.(target, attacker);
        this.camera.triggerHitStop(0.095);
        this.camera.addShake(0.45);
        return true;
      }

      if (exactMatch || adjacentMatch) {
        const baseDrain =
          target.weapon.blockStaminaCost *
          (attacker.isChargedAttack ? 1.55 : 1.0) *
          (adjacentMatch ? 1.75 : 1.0);

        target.spendStamina(baseDrain);
        target.vx = attacker.facing * (attacker.isChargedAttack ? 95 : 55);
        attacker.vx = -attacker.facing * 32;
        target.gainKi(8);

        this.particles.spawnDeflectSparks(contactX, contactY, false);
        this.callbacks.onSound?.('block');
        this.camera.triggerHitStop(0.055);
        this.camera.addShake(0.22);

        if (target.stamina <= 0) {
          target.enterStagger(0.68, attacker.facing * 115);
          this.particles.spawnShockwave(target.x, contactY, 24, PALETTE.crimsonGlow, 0.24);
          this.callout(target.x, target.y - 45, 'ПРОБИТИЕ!', 'GUARD BREAK!', PALETTE.crimsonGlow);
          this.callbacks.onSound?.('guard_break');
        }
        return true;
      }
    }

    // C) Armor absorption check (Kabuto High / Do Mid / Kote Low)
    const hitStance = attacker.stance;
    if (hasArmorAt(target.armor, hitStance)) {
      const breaksArmor =
        attacker.weapon.armorBreakOnQuick ||
        (attacker.isChargedAttack &&
          (attacker.weapon.armorBreakOnCharged || attacker.modifiers.chargedArmorBreak)) ||
        attacker.counterBoostTimer > 0;

      breakArmorAt(target.armor, hitStance);
      this.particles.spawnArmorShatter(
        target.x,
        contactY,
        attacker.facing,
        target.appearance.armor,
        target.appearance.armorHighlight
      );
      if (hitStance === 0) {
        this.particles.spawnSeveredPart(
          'helmet',
          target.x,
          target.y - 36,
          attacker.facing,
          target.appearance.armor,
          target.appearance.armorHighlight,
          target.appearance.headgear
        );
      }
      this.callout(target.x, target.y - 45, 'БРОНЯ СБИТА!', 'ARMOR SHATTER!', PALETTE.steelBright);
      this.callbacks.onSound?.('armor_break');
      this.camera.triggerHitStop(0.085);
      this.camera.addShake(0.42);
      target.hitFlashTimer = 0.14;
      target.enterStagger(breaksArmor ? 0.54 : 0.32, attacker.facing * (breaksArmor ? 108 : 72));
      attacker.gainKi(16);
      return true;
    }

    // D) Unarmored Clean Hit -> Lethal (cleaves through!)
    this.applyLethalHit(attacker, target, hitStance, false);
    return false;
  }

  private applyLethalHit(
    attacker: Fighter,
    target: Fighter,
    hitStance: Stance,
    viaIai: boolean
  ): void {
    const contactY =
      FLOOR_Y - (hitStance === 0 ? 31 : hitStance === 1 ? 22 : 13);

    if (target.isPlayer && target.modifiers.surviveOneLethal && !target.survivedLethalUsed) {
      target.survivedLethalUsed = true;
      target.enterStagger(0.32, attacker.facing * 95);
      target.invulnTimer = 0.65;
      target.stamina = target.maxStamina * 0.65;
      this.blood.spawnSpray(target.x, contactY, attacker.facing, 0.7, false);
      this.particles.spawnShockwave(target.x, contactY, 26, PALETTE.goldBright, 0.25);
      this.callout(target.x, target.y - 46, 'ВОЛЯ!', 'UNDYING!', PALETTE.goldBright);
      this.callbacks.onSound?.('hit_flesh');
      this.camera.triggerHitStop(0.09);
      this.camera.addShake(0.5);
      this.camera.triggerCrimsonFlash(0.8);
      return;
    }

    const dmg = attacker.counterBoostTimer > 0 && attacker.modifiers.counterDamageBoost ? 2 : 1;
    target.hp -= dmg;

    if (target.hp > 0) {
      target.bossPhase++;
      target.hitFlashTimer = 0.18;
      target.enterStagger(0.38, attacker.facing * 105);
      target.invulnTimer = 0.45;
      target.stamina = target.maxStamina;
      this.blood.spawnSpray(target.x, contactY, attacker.facing, 0.95, false);
      this.particles.spawnShockwave(target.x, contactY, 32, PALETTE.crimsonGlow, 0.3);
      this.callbacks.onSound?.('hit_flesh');
      this.camera.triggerHitStop(0.095);
      this.camera.addShake(0.55);
      this.camera.triggerCrimsonFlash(0.75);
      this.callbacks.onBossPhaseChange?.(target);
      return;
    }

    // FATAL STRIKE!
    let dismember: DismemberType = 'none';
    if (this.goreLevel === 'high') {
      if (hitStance === 0 && (viaIai || attacker.isChargedAttack || Math.random() < 0.62)) {
        dismember = 'head';
        this.particles.spawnSeveredPart(
          'head',
          target.x,
          target.y - 34,
          attacker.facing,
          target.appearance.skin,
          target.appearance.hairColor
        );
      } else if (hitStance === 1 && (viaIai || Math.random() < 0.5)) {
        dismember = 'arm';
        this.particles.spawnSeveredPart(
          'arm',
          target.x,
          target.y - 23,
          attacker.facing,
          target.appearance.haori,
          target.appearance.skin
        );
      } else if (hitStance === 2 && Math.random() < 0.35) {
        dismember = 'torso_cut';
      }
    }

    // Drop victim's weapon spinning through the air to stick in the ground!
    this.particles.spawnDroppedWeapon(
      target.weaponId,
      target.appearance,
      target.x,
      target.y - 24,
      attacker.facing
    );

    target.die(attacker.facing, dismember);

    this.blood.spawnSpray(target.x, contactY, attacker.facing, viaIai ? 1.55 : 1.25, true);
    this.blood.addPool(target.x + attacker.facing * 8, viaIai ? 18 : 14);

    this.callbacks.onSound?.('kill');
    this.camera.triggerHitStop(viaIai ? 0.11 : 0.095);
    this.camera.addShake(viaIai ? 0.85 : 0.65);
    this.camera.triggerKurosawa(viaIai ? 0.28 : 0.19);
    this.camera.triggerCrimsonFlash(viaIai ? 0.9 : 0.55);

    attacker.gainKi(viaIai ? 15 : 28);
    if (attacker.modifiers.killStaminaRestore > 0) {
      attacker.stamina = Math.min(
        attacker.maxStamina,
        attacker.stamina + attacker.maxStamina * attacker.modifiers.killStaminaRestore
      );
    }
    if (attacker.modifiers.bloodlustSpeedOnKill) {
      attacker.bloodlustTimer = 3.5;
    }

    this.callbacks.onKill?.(attacker, target, viaIai);
  }

  private findNearestOpponent(fighter: Fighter, fighters: Fighter[]): Fighter | null {
    let best: Fighter | null = null;
    let bestDist = Infinity;
    for (const other of fighters) {
      if (other.team === fighter.team || !other.isAlive) continue;
      const d = Math.abs(other.x - fighter.x);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }
}
