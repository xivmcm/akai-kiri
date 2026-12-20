import { FLOOR_Y } from '../types';
import { Fighter, SlashArc } from '../combat/Fighter';
import { getFighterSprites } from './SpriteGenerator';
import { PALETTE } from './Palette';
import { getAttackHitbox, getFighterHurtbox, getShoveHitbox } from '../combat/Hitbox';

interface RigPose {
  hipX: number;
  hipY: number;
  torsoAngle: number;
  headAngle: number;
  hiltX: number;        // Target primary (front) hand X in local fighter space (facing right)
  hiltY: number;        // Target primary (front) hand Y
  weaponAngle: number;  // Radians, 0 = pointing right, + = clockwise (down)
  frontFootX: number;
  frontFootY: number;
  backFootX: number;
  backFootY: number;
  twoHanded: boolean;
  offhandX: number;     // Back hand target when single-handed / dual-wielding / holding saya
  offhandY: number;
  offhandAngle: number; // Secondary wakizashi angle when dual-wielding
  rollSpin: number;     // Full-body somersault rotation for roll
  edgeUp: boolean;      // Flip blade vertically (edge-up for Iai draw/sheathe)
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function solveTwoBoneIK(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  bendSign: 1 | -1
): { ex: number; ey: number; hx: number; hy: number } {
  const dx = tx - sx;
  const dy = ty - sy;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const maxReach = l1 + l2 - 0.15;
  const minReach = Math.abs(l1 - l2) + 0.15;
  const dist = Math.max(minReach, Math.min(maxReach, rawDist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist)));
  const angleA = Math.acos(cosA);
  const elbowAngle = baseAngle + bendSign * angleA;

  const ex = sx + Math.cos(elbowAngle) * l1;
  const ey = sy + Math.sin(elbowAngle) * l1;
  const hx = sx + (dx / rawDist) * dist;
  const hy = sy + (dy / rawDist) * dist;
  return { ex, ey, hx, hy };
}

function computeTargetPose(f: Fighter): RigPose {
  const breathe = Math.sin(f.animTime * 3.1) * 0.7;
  const isNaginata = f.weaponId === 'naginata';
  const isOdachi = f.weaponId === 'odachi';
  const isWakizashi = f.weaponId === 'wakizashi';

  // Weapon-tailored neutral Kenjutsu / Sojutsu stances (ZERO floor clipping in Low stance!)
  let neutralHiltX = 8;
  let neutralHiltY = -23 + breathe;
  let neutralAngle = -0.22;

  if (f.stance === 0) {
    // High Guard (Jodan-no-kamae)
    if (isNaginata) {
      neutralHiltX = 7;
      neutralHiltY = -30 + breathe;
      neutralAngle = -0.52;
    } else if (isOdachi) {
      neutralHiltX = 2;
      neutralHiltY = -33 + breathe;
      neutralAngle = -2.18;
    } else if (isWakizashi) {
      neutralHiltX = 8;
      neutralHiltY = -31 + breathe;
      neutralAngle = -0.78;
    } else {
      // Classic Samurai Jodan overhead guard
      neutralHiltX = 4;
      neutralHiltY = -34 + breathe;
      neutralAngle = -1.95;
    }
  } else if (f.stance === 1) {
    // Mid Guard (Chudan-no-kamae)
    if (isNaginata) {
      neutralHiltX = 9;
      neutralHiltY = -22 + breathe;
      neutralAngle = -0.14;
    } else if (isOdachi) {
      neutralHiltX = 7;
      neutralHiltY = -23 + breathe;
      neutralAngle = -0.18;
    } else if (isWakizashi) {
      neutralHiltX = 9;
      neutralHiltY = -24 + breathe;
      neutralAngle = -0.25;
    } else {
      neutralHiltX = 8;
      neutralHiltY = -23 + breathe;
      neutralAngle = -0.24;
    }
  } else {
    // Low Guard (Gedan-no-kamae) — blade tip hovers cleanly 3-4px ABOVE ground!
    if (isNaginata) {
      neutralHiltX = 9;
      neutralHiltY = -19 + breathe;
      neutralAngle = 0.22;
    } else if (isOdachi) {
      neutralHiltX = 6;
      neutralHiltY = -20 + breathe;
      neutralAngle = 0.24;
    } else if (isWakizashi) {
      neutralHiltX = 9;
      neutralHiltY = -19 + breathe;
      neutralAngle = 0.42;
    } else {
      neutralHiltX = 8;
      neutralHiltY = -19 + breathe;
      neutralAngle = 0.34;
    }
  }

  // Dual Wakizashi offhand ready stance
  const offIdleX = f.stance === 0 ? 1 : f.stance === 1 ? -4 : -2;
  const offIdleY = f.stance === 0 ? -24 : f.stance === 1 ? -20 : -18;
  const offIdleAngle = f.stance === 0 ? -0.35 : f.stance === 1 ? 2.65 : 2.35;

  const pose: RigPose = {
    hipX: 0,
    hipY: -17 + (f.stance === 2 ? 2.5 : 0) + breathe * 0.35,
    torsoAngle: f.stance === 2 ? 0.14 : f.stance === 0 ? -0.04 : 0.06,
    headAngle: 0,
    hiltX: neutralHiltX,
    hiltY: neutralHiltY,
    weaponAngle: neutralAngle,
    frontFootX: 7,
    frontFootY: 0,
    backFootX: -7,
    backFootY: 0,
    twoHanded: !isWakizashi,
    offhandX: offIdleX,
    offhandY: offIdleY,
    offhandAngle: offIdleAngle,
    rollSpin: 0,
    edgeUp: false,
  };

  // Walking stride
  if (f.action === 'walk_fwd' || f.action === 'walk_back' || f.action === 'entering') {
    const stride = Math.sin(f.walkCycle) * 6.5;
    const liftA = Math.max(0, Math.cos(f.walkCycle)) * 2.5;
    const liftB = Math.max(0, -Math.cos(f.walkCycle)) * 2.5;
    pose.frontFootX = 4 + stride;
    pose.frontFootY = -liftA;
    pose.backFootX = -4 - stride;
    pose.backFootY = -liftB;
    pose.hipY += Math.abs(Math.sin(f.walkCycle)) * 1.1;
    pose.torsoAngle += f.action === 'walk_back' ? -0.07 : 0.11;
  }

  // Entrance & Unsheathing (Naginata carried in-hand over shoulder; swords drawn from saya!)
  if (f.action === 'entering' && !f.bladeDrawn) {
    if (isNaginata) {
      // Carry Naginata polearm resting diagonally across shoulder with both hands!
      pose.hiltX = 5;
      pose.hiltY = -28;
      pose.weaponAngle = -0.82;
      pose.twoHanded = true;
    } else if (isOdachi) {
      // Hand reaching up to back-slung Odachi hilt
      pose.hiltX = -3;
      pose.hiltY = -32;
      pose.weaponAngle = -2.4;
      pose.twoHanded = false;
      pose.offhandX = 2;
      pose.offhandY = -20;
    } else {
      // Hand resting calmly on katana hilt in saya at left hip
      pose.hiltX = -2;
      pose.hiltY = -17;
      pose.weaponAngle = 2.75;
      pose.twoHanded = false;
      pose.offhandX = -4;
      pose.offhandY = -17;
      pose.edgeUp = true;
    }
  } else if (f.action === 'unsheathing') {
    const t = Math.min(1, f.actionTimer / 0.42);
    const eased = 1 - Math.pow(1 - t, 3);
    if (isNaginata) {
      // Snap Naginata smoothly from shoulder carry into mid combat guard!
      pose.hiltX = lerp(5, neutralHiltX, eased);
      pose.hiltY = lerp(-28, neutralHiltY, eased);
      pose.weaponAngle = lerp(-0.82, neutralAngle, eased);
      pose.twoHanded = true;
    } else if (isOdachi) {
      pose.hiltX = lerp(-3, neutralHiltX, eased);
      pose.hiltY = lerp(-34, neutralHiltY, eased);
      pose.weaponAngle = lerp(-2.45, neutralAngle, eased);
      pose.twoHanded = t > 0.55;
      pose.offhandX = -2;
      pose.offhandY = -22;
    } else {
      pose.hiltX = lerp(-2, neutralHiltX, eased);
      pose.hiltY = lerp(-17, neutralHiltY, eased);
      pose.weaponAngle = lerp(2.65, neutralAngle, eased);
      pose.twoHanded = !isWakizashi && t > 0.65;
      pose.offhandX = -5;
      pose.offhandY = -17;
      pose.edgeUp = t < 0.4;
    }
  }

  // Windup (coiled anticipation + charged tremor)
  if (f.action === 'windup') {
    const t = Math.min(1, f.windupHoldTime / Math.max(0.1, f.weapon.quickWindup));
    const chargeShake = f.isChargedAttack ? Math.sin(f.animTime * 48) * 0.8 : 0;
    pose.torsoAngle = -0.22 * t;
    pose.hipX = -2 * t;
    pose.hipY += 2 * t;
    pose.frontFootX = 9;
    pose.backFootX = -9;

    if (f.stance === 0) {
      // Deep overhead Jodan coil
      pose.hiltX = 2 - 4 * t + chargeShake;
      pose.hiltY = -34 - 3 * t;
      pose.weaponAngle = isNaginata ? -1.45 - 0.35 * t : -2.25 - 0.35 * t;
    } else if (f.stance === 1) {
      // Coiled side-hip horizontal cut / Naginata thrust pull-back
      if (isNaginata) {
        pose.hiltX = 2 - 5 * t + chargeShake;
        pose.hiltY = -23;
        pose.weaponAngle = -0.06;
      } else {
        pose.hiltX = 1 - 5 * t + chargeShake;
        pose.hiltY = -24;
        pose.weaponAngle = -2.72;
      }
    } else {
      // Low crouched reverse-sweep coil (never clips ground!)
      pose.hiltX = 1 - 4 * t + chargeShake;
      pose.hiltY = -18 + 1 * t;
      pose.weaponAngle = isNaginata ? 0.34 : 2.35;
    }

    if (isWakizashi) {
      pose.offhandX = f.comboStep === 1 ? -5 : 7;
      pose.offhandY = -22;
      pose.offhandAngle = f.comboStep === 1 ? -2.4 : 0.45;
    }
  }

  // Active Attack Swing (dynamic commitment synced to hitboxes!)
  if (f.action === 'attack') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    const eased = 1 - Math.pow(1 - t, 3);
    pose.torsoAngle = -0.15 + 0.45 * eased;
    pose.hipX = -1 + 5.5 * eased;
    pose.hipY += 2.2;
    pose.frontFootX = 11;
    pose.backFootX = -9;

    if (f.stance === 0) {
      // Sweeping downward Kesa-giri cut: stops cleanly above floor (+0.38 rad)!
      pose.hiltX = -1 + 13 * eased;
      pose.hiltY = -35 + 15 * eased;
      pose.weaponAngle = isNaginata
        ? -1.45 + 1.8 * eased
        : -2.35 + 2.72 * eased;
    } else if (f.stance === 1) {
      if (isNaginata) {
        // Long lightning polearm thrust!
        pose.hiltX = -2 + 15 * eased;
        pose.hiltY = -23;
        pose.weaponAngle = -0.05 + 0.08 * eased;
      } else {
        // Horizontal mid decapitation/torso slash
        pose.hiltX = -3 + 15 * eased;
        pose.hiltY = -23;
        pose.weaponAngle = -1.65 + 1.9 * eased;
      }
    } else {
      // Rising low-to-mid upward leg/torso sweep!
      pose.hiltX = -1 + 13 * eased;
      pose.hiltY = -16 - 6 * eased;
      pose.weaponAngle = isNaginata
        ? 0.32 - 0.52 * eased
        : 0.72 - 1.15 * eased;
    }

    if (isWakizashi) {
      // Twin alternating blades: on comboStep 1 the offhand blade slashes forward!
      if (f.comboStep === 1) {
        pose.offhandX = -2 + 14 * eased;
        pose.offhandY = -24;
        pose.offhandAngle = -2.0 + 2.35 * eased;
        pose.hiltX = 2;
        pose.hiltY = -21;
        pose.weaponAngle = 2.4;
      } else {
        pose.offhandX = 5 - 7 * eased;
        pose.offhandY = -20;
        pose.offhandAngle = 2.6;
      }
    }
  }

  // Recovery follow-through
  if (f.action === 'recovery') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.torsoAngle = 0.25 * (1 - t);
    pose.hipX = 3 * (1 - t);
    pose.hiltX = lerp(11, neutralHiltX, t);
    pose.hiltY = lerp(f.stance === 0 ? -20 : f.stance === 1 ? -22 : -21, neutralHiltY, t);
    const endA = f.stance === 0 ? 0.36 : f.stance === 1 ? 0.22 : -0.35;
    pose.weaponAngle = lerpAngle(endA, neutralAngle, t);
  }

  // Block & Perfect Deflect (authentic tight guard — ZERO floor clipping!)
  if (f.action === 'block' || f.action === 'deflect_pose') {
    pose.torsoAngle = -0.07;
    pose.hipY += 1.5;
    pose.frontFootX = 8;
    pose.backFootX = -8;
    if (f.stance === 0) {
      // High roof parry: blade tilted diagonally above head
      pose.hiltX = 7;
      pose.hiltY = -33;
      pose.weaponAngle = -0.32;
    } else if (f.stance === 1) {
      // Mid upright parry: vertical katana wall in front of chest
      pose.hiltX = 9;
      pose.hiltY = -20;
      pose.weaponAngle = -1.32;
    } else {
      // Low shin parry: hilt raised to chest, blade angling down-forward stopping cleanly above ankle!
      pose.hiltX = 8;
      pose.hiltY = -24;
      pose.weaponAngle = isOdachi || isNaginata ? 0.34 : 0.48;
    }
    if (isWakizashi) {
      // Crossed twin wakizashi X-guard!
      pose.offhandX = 8;
      pose.offhandY = pose.hiltY + 2;
      pose.offhandAngle = f.stance === 1 ? 0.72 : -0.95;
    }
    if (f.action === 'deflect_pose') {
      // Crisp outward deflection flick!
      pose.torsoAngle = 0.1;
      pose.hiltX += 3;
      pose.weaponAngle -= 0.42;
    }
  }

  // Shove / Front Push-Kick
  if (f.action === 'shove') {
    const t = Math.sin(Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration)) * Math.PI);
    pose.torsoAngle = -0.22 * t;
    pose.frontFootX = 5 + 15 * t;
    pose.frontFootY = -14 * t;
    pose.backFootX = -6;
    pose.hiltX = 2;
    pose.hiltY = -26;
    pose.weaponAngle = -1.6;
  }

  // Dash / Combat Somersault Roll
  if (f.action === 'dash') {
    const forward = f.dashDir === f.facing;
    pose.torsoAngle = forward ? 0.36 : -0.26;
    pose.hipY += 4;
    pose.frontFootX = 10;
    pose.backFootX = -10;
    pose.hiltX = 3;
    pose.hiltY = -21;
    pose.weaponAngle = isNaginata ? -0.35 : 2.35;
  } else if (f.action === 'roll') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.hipY = -12;
    pose.torsoAngle = 0.45;
    pose.frontFootX = 4;
    pose.frontFootY = -5;
    pose.backFootX = -4;
    pose.backFootY = -4;
    pose.hiltX = 3;
    pose.hiltY = -16;
    pose.weaponAngle = 2.45;
    pose.rollSpin = (f.dashDir === f.facing ? 1 : -1) * t * Math.PI * 2;
  }

  // Stagger / Exhausted
  if (f.action === 'stagger') {
    pose.torsoAngle = -0.36;
    pose.headAngle = -0.28;
    pose.hipX = -3;
    pose.hiltX = -1;
    pose.hiltY = -29;
    pose.weaponAngle = -2.1;
  } else if (f.action === 'exhausted') {
    const pant = Math.sin(f.animTime * 10) * 1.4;
    pose.torsoAngle = 0.28;
    pose.headAngle = 0.25;
    pose.hipY += 3.5 + pant * 0.5;
    pose.hiltX = 6;
    pose.hiltY = -17 + pant;
    pose.weaponAngle = 0.38;
  }

  // Iaijutsu Prep / Dash / Sheathe (authentic Battoujutsu!)
  if (f.action === 'iai_prep') {
    pose.hipY += 6;
    pose.torsoAngle = 0.36;
    pose.frontFootX = 10;
    pose.backFootX = -10;
    pose.hiltX = -1;
    pose.hiltY = -15;
    pose.weaponAngle = 2.88;
    pose.twoHanded = false;
    pose.offhandX = -5;
    pose.offhandY = -15;
    pose.edgeUp = true;
  } else if (f.action === 'iai_dash') {
    pose.hipY += 7;
    pose.torsoAngle = 0.48;
    pose.frontFootX = 12;
    pose.backFootX = -12;
    pose.hiltX = 12;
    pose.hiltY = -18;
    pose.weaponAngle = -0.06;
    pose.twoHanded = false;
    pose.offhandX = -6;
    pose.offhandY = -17;
  } else if (f.action === 'iai_sheathe') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.torsoAngle = 0.08;
    pose.hiltX = lerp(9, -2, t);
    pose.hiltY = lerp(-19, -17, t);
    pose.weaponAngle = lerp(0.2, 2.75, t);
    pose.twoHanded = false;
    pose.offhandX = -5;
    pose.offhandY = -17;
    pose.edgeUp = true;
  }

  // Chiburi (blood flick after victory)
  if (f.action === 'chiburi') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    if (t < 0.45) {
      const p = t / 0.45;
      pose.hiltX = 7 + 4 * p;
      pose.hiltY = -28 + 10 * p;
      pose.weaponAngle = -1.1 + 1.55 * p;
    } else {
      const p = (t - 0.45) / 0.55;
      pose.hiltX = lerp(11, -2, p);
      pose.hiltY = -17;
      pose.weaponAngle = lerp(0.45, 2.75, p);
    }
    pose.twoHanded = false;
    pose.offhandX = -5;
    pose.offhandY = -17;
    pose.edgeUp = t > 0.5;
  }

  return pose;
}

export class FighterRenderer {
  private smoothedPoses = new Map<string, RigPose>();

  public clearCache(): void {
    this.smoothedPoses.clear();
  }

  private getSmoothedPose(f: Fighter): RigPose {
    const target = computeTargetPose(f);
    const prev = this.smoothedPoses.get(f.id);
    if (!prev || f.action === 'roll' || f.action === 'iai_dash') {
      this.smoothedPoses.set(f.id, { ...target });
      return target;
    }

    // Snappy responsiveness on active attacks/blocks/deflects; buttery smooth on stance/walk/recovery
    const alpha =
      f.action === 'attack' || f.action === 'deflect_pose' || f.action === 'shove'
        ? 0.58
        : f.action === 'windup' || f.action === 'block' || f.action === 'stagger'
          ? 0.42
          : 0.28;

    const next: RigPose = {
      hipX: lerp(prev.hipX, target.hipX, alpha),
      hipY: lerp(prev.hipY, target.hipY, alpha),
      torsoAngle: lerpAngle(prev.torsoAngle, target.torsoAngle, alpha),
      headAngle: lerpAngle(prev.headAngle, target.headAngle, alpha),
      hiltX: lerp(prev.hiltX, target.hiltX, alpha),
      hiltY: lerp(prev.hiltY, target.hiltY, alpha),
      weaponAngle: lerpAngle(prev.weaponAngle, target.weaponAngle, alpha),
      frontFootX: lerp(prev.frontFootX, target.frontFootX, alpha),
      frontFootY: lerp(prev.frontFootY, target.frontFootY, alpha),
      backFootX: lerp(prev.backFootX, target.backFootX, alpha),
      backFootY: lerp(prev.backFootY, target.backFootY, alpha),
      twoHanded: target.twoHanded,
      offhandX: lerp(prev.offhandX, target.offhandX, alpha),
      offhandY: lerp(prev.offhandY, target.offhandY, alpha),
      offhandAngle: lerpAngle(prev.offhandAngle, target.offhandAngle, alpha),
      rollSpin: target.rollSpin,
      edgeUp: target.edgeUp,
    };

    this.smoothedPoses.set(f.id, next);
    return next;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    f: Fighter,
    showStanceIndicator: boolean,
    showHitboxes: boolean
  ): void {
    const sprites = getFighterSprites(f.appearance);

    // 1. Soft feathered ground contact shadow (no ugly flat grey bar!)
    ctx.save();
    const shadowW = f.action === 'dead' ? 30 : 18;
    const shadowX = f.action === 'dead' ? f.x + f.deathFallDir * 10 : f.x;
    ctx.fillStyle = 'rgba(6, 5, 10, 0.26)';
    ctx.fillRect(Math.round(shadowX - shadowW / 2 - 2), FLOOR_Y, shadowW + 4, 3);
    ctx.fillStyle = 'rgba(6, 5, 10, 0.46)';
    ctx.fillRect(Math.round(shadowX - shadowW / 2), FLOOR_Y, shadowW, 2);
    ctx.restore();

    // 2. Render Verlet cloth behind body
    if (f.appearance.hasScarf && f.dismemberment !== 'head') {
      f.scarf.render(ctx, f.appearance.scarf, f.appearance.scarfShadow, 2);
    }
    if (f.appearance.hasRibbons && f.armor.high && f.dismemberment !== 'head') {
      f.ribbon.render(ctx, f.appearance.haoriTrim, PALETTE.goldDark, 1);
    }

    // 3. Render corpse if dead
    if (f.action === 'dead') {
      this.renderDeadBody(ctx, f, sprites);
      return;
    }

    const pose = this.getSmoothedPose(f);
    const fx = Math.round(f.x);
    const fy = Math.round(f.y);

    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(f.facing, 1);

    // Whole-body somersault rotation during Roll!
    if (Math.abs(pose.rollSpin) > 0.01) {
      ctx.translate(0, -14);
      ctx.rotate(pose.rollSpin);
      ctx.translate(0, 14);
    }

    const hipX = pose.hipX;
    const hipY = pose.hipY;
    const torsoLen = 15;
    const shX = hipX + Math.sin(pose.torsoAngle) * torsoLen;
    const shY = hipY - Math.cos(pose.torsoAngle) * torsoLen;

    // Back-slung Odachi scabbard (drawn behind torso & back leg!)
    if (f.weapon.hasSaya && f.weapon.backSaya) {
      ctx.save();
      ctx.translate(Math.round(shX - 3), Math.round(shY + 3));
      ctx.rotate(2.25);
      ctx.drawImage(sprites.sayaOdachi, -6, -2);
      ctx.restore();
    }

    // Back leg
    this.drawLeg(ctx, sprites, hipX - 2, hipY + 2, pose.backFootX, pose.backFootY, f.armor.low, true);

    // Hip Scabbard (Katana or twin Wakizashi — NEVER drawn for Naginata!)
    if (f.weapon.hasSaya && !f.weapon.backSaya) {
      const sayaSprite = f.weaponId === 'wakizashi' ? sprites.sayaWakizashi : sprites.sayaKatana;
      ctx.save();
      ctx.translate(Math.round(hipX - 4), Math.round(hipY + 1));
      ctx.rotate(2.85);
      ctx.drawImage(sayaSprite, -3, -2);
      if (f.weaponId === 'wakizashi') {
        ctx.translate(1, 3);
        ctx.drawImage(sayaSprite, -3, -2);
      }
      ctx.restore();
    }

    // SOLVE FRONT ARM IK FIRST so the weapon ALWAYS anchors directly to the hand!
    const frontArm = solveTwoBoneIK(shX + 1, shY + 2, pose.hiltX, pose.hiltY, 8, 8.5, 1);
    const gripX = frontArm.hx;
    const gripY = frontArm.hy;

    // Compute exact BACK HAND grip along weapon handle / polearm shaft!
    const span = f.weapon.twoHandSpan;
    const backTargetX = pose.twoHanded && span > 0
      ? gripX - Math.cos(pose.weaponAngle) * span
      : pose.offhandX;
    const backTargetY = pose.twoHanded && span > 0
      ? gripY - Math.sin(pose.weaponAngle) * span
      : pose.offhandY;

    const backArm = solveTwoBoneIK(shX - 2, shY + 2, backTargetX, backTargetY, 8, 8.5, 1);

    // Draw Back Arm behind torso/weapon
    this.drawArm(ctx, sprites, shX - 2, shY + 2, backArm.ex, backArm.ey, backArm.hx, backArm.hy, f.armor.low, true);

    // Off-hand Wakizashi anchored directly to Back Hand!
    if (f.weaponId === 'wakizashi' && f.bladeDrawn) {
      ctx.save();
      ctx.translate(Math.round(backArm.hx), Math.round(backArm.hy));
      ctx.rotate(pose.offhandAngle);
      ctx.drawImage(sprites.weapons.wakizashi, -5, -3);
      ctx.restore();
    }

    // Front leg
    this.drawLeg(ctx, sprites, hipX + 2, hipY + 2, pose.frontFootX, pose.frontFootY, f.armor.low, false);

    // Torso sprite
    const torsoSprite = f.armor.mid ? sprites.torsoArmored : sprites.torsoNoArmor;
    ctx.save();
    ctx.translate(Math.round((hipX + shX) * 0.5), Math.round((hipY + shY) * 0.5));
    ctx.rotate(pose.torsoAngle);
    ctx.drawImage(torsoSprite, -8, -11);
    ctx.restore();

    // Head sprite
    const headSprite = f.armor.high ? sprites.headArmored : sprites.headNoArmor;
    const headX = shX + Math.sin(pose.torsoAngle) * 4;
    const headY = shY - Math.cos(pose.torsoAngle) * 4;
    ctx.save();
    ctx.translate(Math.round(headX), Math.round(headY));
    ctx.rotate(pose.torsoAngle * 0.5 + pose.headAngle);
    ctx.drawImage(headSprite, -10, -14);
    ctx.restore();

    // Primary weapon anchored DIRECTLY to Front Hand (gripX, gripY)!
    // Naginata is ALWAYS visible in-hand (even during walk-in!); swords visible when drawn/unsheathing/iai.
    const showWeapon =
      f.weaponId === 'naginata' ||
      f.bladeDrawn ||
      f.action === 'unsheathing' ||
      f.action === 'iai_prep' ||
      f.action === 'iai_sheathe';

    if (showWeapon) {
      const wepSprite = sprites.weapons[f.weaponId];
      // For two-handed weapons, orient weapon cleanly through BOTH hands when back hand reaches!
      let finalAngle = pose.weaponAngle;
      if (pose.twoHanded && span >= 5) {
        const bdx = gripX - backArm.hx;
        const bdy = gripY - backArm.hy;
        const handDist = Math.hypot(bdx, bdy);
        if (handDist >= span * 0.55) {
          // Subtle blend toward exact back-hand-to-front-hand vector so BOTH hands visibly sit ON the hilt/shaft!
          const handAxisAngle = Math.atan2(bdy, bdx);
          finalAngle = lerpAngle(pose.weaponAngle, handAxisAngle, f.weaponId === 'naginata' ? 0.85 : 0.45);
        }
      }

      ctx.save();
      ctx.translate(Math.round(gripX), Math.round(gripY));
      ctx.rotate(finalAngle);
      if (pose.edgeUp) ctx.scale(1, -1);
      ctx.drawImage(wepSprite, -f.weapon.hiltOffset, -Math.floor(wepSprite.height / 2));

      // Charged attack golden glint at blade tip!
      if (f.action === 'windup' && f.isChargedAttack) {
        const tipX = f.weapon.bladeLength;
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(tipX - 3, -1, 7, 2);
        ctx.fillRect(tipX, -4, 1, 8);
      }

      // Iai prep crimson glint at hilt/tsuba!
      if (f.action === 'iai_prep') {
        ctx.fillStyle = PALETTE.crimsonGlow;
        ctx.fillRect(-1, -4, 5, 8);
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(1, -1, 2, 2);
      }

      // Unsheathe metallic glint at guard!
      if (f.action === 'unsheathing' && f.actionTimer > 0.1 && f.actionTimer < 0.3) {
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(4, -3, 1, 7);
        ctx.fillRect(1, 0, 7, 1);
      }
      ctx.restore();
    }

    // Draw Front Arm OVER weapon hilt so the gripping fist wraps cleanly around the tsuka/shaft!
    this.drawArm(ctx, sprites, shX + 1, shY + 2, frontArm.ex, frontArm.ey, frontArm.hx, frontArm.hy, f.armor.low, false);

    // Exhausted sweat drop / stagger stars indicator
    if (f.action === 'stagger') {
      const ox = Math.round(Math.sin(f.animTime * 18) * 5);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(Math.round(headX + ox - 1), Math.round(headY - 12), 2, 2);
      ctx.fillRect(Math.round(headX - ox - 1), Math.round(headY - 11), 2, 2);
    } else if (f.action === 'exhausted') {
      const dropY = Math.round((f.animTime * 14) % 6);
      ctx.fillStyle = PALETTE.steelBright;
      ctx.fillRect(Math.round(headX + 5), Math.round(headY - 8 + dropY), 1, 2);
    }

    // Hit flash overlay tint
    if (f.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 240, 220, 0.55)';
      ctx.fillRect(-7, -38, 14, 38);
    }

    ctx.restore();

    // 4. Render active Slash Arc ribbons in world coordinates
    for (const arc of f.slashArcs) {
      this.renderSlashArc(ctx, arc);
    }

    // 5. Sleek Diegetic Stance Rail beside fighter
    if (showStanceIndicator && !f.isEntering) {
      this.renderStanceIndicator(ctx, f);
    }

    // 6. Exact WYSIWYG Hitbox & Hurtbox Overlay (100% synced to CombatSystem!)
    if (showHitboxes) {
      this.renderHitboxOverlay(ctx, f);
    }
  }

  private drawLeg(
    ctx: CanvasRenderingContext2D,
    sprites: ReturnType<typeof getFighterSprites>,
    hx: number,
    hy: number,
    fx: number,
    fy: number,
    armored: boolean,
    isBack: boolean
  ): void {
    const leg = solveTwoBoneIK(hx, hy, fx, fy - 1, 9, 9, -1);
    const a1 = Math.atan2(leg.ey - hy, leg.ex - hx) - Math.PI / 2;
    const a2 = Math.atan2(leg.hy - leg.ey, leg.hx - leg.ex) - Math.PI / 2;

    ctx.save();
    if (isBack) ctx.globalAlpha = 0.85;
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(a1);
    ctx.drawImage(sprites.thigh, -2, 0);
    ctx.restore();

    ctx.save();
    if (isBack) ctx.globalAlpha = 0.85;
    ctx.translate(Math.round(leg.ex), Math.round(leg.ey));
    ctx.rotate(a2);
    ctx.drawImage(armored ? sprites.shinArmored : sprites.shin, -2, 0);
    ctx.restore();
  }

  private drawArm(
    ctx: CanvasRenderingContext2D,
    sprites: ReturnType<typeof getFighterSprites>,
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    hx: number,
    hy: number,
    armored: boolean,
    isBack: boolean
  ): void {
    const a1 = Math.atan2(ey - sy, ex - sx) - Math.PI / 2;
    const a2 = Math.atan2(hy - ey, hx - ex) - Math.PI / 2;

    ctx.save();
    if (isBack) ctx.globalAlpha = 0.86;
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(a1);
    ctx.drawImage(sprites.upperArm, -2, 0);
    ctx.restore();

    ctx.save();
    if (isBack) ctx.globalAlpha = 0.86;
    ctx.translate(Math.round(ex), Math.round(ey));
    ctx.rotate(a2);
    ctx.drawImage(armored ? sprites.forearmArmored : sprites.forearm, -2, 0);
    ctx.restore();
  }

  private renderDeadBody(
    ctx: CanvasRenderingContext2D,
    f: Fighter,
    sprites: ReturnType<typeof getFighterSprites>
  ): void {
    ctx.save();
    ctx.translate(Math.round(f.x), Math.round(f.y - 2));
    ctx.rotate(f.deathFallDir * f.deathFallAngle);
    ctx.scale(f.facing, 1);

    ctx.drawImage(sprites.thigh, -4, -14);
    ctx.drawImage(sprites.shin, -4, -6);

    const torso = f.armor.mid ? sprites.torsoArmored : sprites.torsoNoArmor;
    ctx.drawImage(torso, -8, -30);

    if (f.dismemberment === 'head') {
      ctx.fillStyle = PALETTE.bloodBright;
      ctx.fillRect(-3, -31, 6, 3);
    } else {
      const head = f.armor.high ? sprites.headArmored : sprites.headNoArmor;
      ctx.drawImage(head, -10, -42);
    }

    if (f.dismemberment === 'arm') {
      ctx.fillStyle = PALETTE.bloodBright;
      ctx.fillRect(2, -26, 3, 4);
    } else {
      ctx.drawImage(sprites.upperArm, 2, -26);
    }

    ctx.restore();
  }

  private renderSlashArc(ctx: CanvasRenderingContext2D, arc: SlashArc): void {
    const ratio = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.translate(Math.round(arc.x), Math.round(arc.y));
    ctx.scale(arc.facing, 1);

    const startA = arc.stance === 0 ? -1.45 : arc.stance === 1 ? -0.65 : 0.72;
    const endA = arc.stance === 0 ? 0.45 : arc.stance === 1 ? 0.52 : -0.68;
    const steps = 18;
    const r = arc.radius;

    // Outer calligraphic crescent
    ctx.globalAlpha = ratio * 0.85;
    ctx.fillStyle = arc.color;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      // Tapered katana smear: razor-thin tail -> bold leading cutting edge!
      const taper = Math.pow(t, 0.7) * Math.sin(t * Math.PI);
      const thickness = taper * (arc.charged ? 8 : 5.5) * ratio;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.62;
      ctx.fillRect(
        Math.round(px - thickness / 2),
        Math.round(py - thickness / 2),
        Math.max(1, Math.round(thickness)),
        Math.max(1, Math.round(thickness))
      );
    }

    // Razor-bright edge core
    ctx.globalAlpha = Math.min(1, ratio * 1.3);
    ctx.fillStyle = arc.coreColor;
    for (let i = 2; i < steps; i++) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      const px = Math.cos(a) * (r + 1.5);
      const py = Math.sin(a) * (r + 1.5) * 0.62;
      ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
    }

    ctx.restore();
  }

  private renderStanceIndicator(ctx: CanvasRenderingContext2D, f: Fighter): void {
    // Sleek vertical 3-tier stance rail positioned clearly outside silhouette (20px behind fighter)
    const ix = Math.round(f.x - f.facing * 20);
    const topY = Math.round(f.y - 34);

    // Subtle vertical spine rail connecting the 3 guard tiers
    ctx.fillStyle = 'rgba(216, 224, 236, 0.16)';
    ctx.fillRect(ix, topY + 2, 1, 18);

    for (let s = 0; s < 3; s++) {
      const sy = topY + s * 8;
      const active = f.stance === s;
      if (active) {
        const col =
          f.action === 'windup'
            ? f.isChargedAttack
              ? PALETTE.goldBright
              : PALETTE.crimsonGlow
            : f.action === 'block'
              ? f.isInDeflectWindow
                ? PALETTE.goldBright
                : PALETTE.steelBright
              : f.isPlayer
                ? PALETTE.goldBright
                : PALETTE.crimsonGlow;

        // Crisp unmistakable directional chevron (▲ High / ▶ Mid / ▼ Low)
        const dir = f.facing;
        ctx.fillStyle = col;
        if (s === 0) {
          // Upward triangle chevron ▲
          ctx.fillRect(ix, sy - 1, 1, 1);
          ctx.fillRect(ix - 1, sy, 3, 1);
          ctx.fillRect(ix - 2, sy + 1, 5, 1);
        } else if (s === 1) {
          // Forward triangle arrow ▶ / ◀
          ctx.fillRect(ix - dir, sy - 1, 1, 5);
          ctx.fillRect(ix, sy, 1, 3);
          ctx.fillRect(ix + dir, sy + 1, 1, 1);
        } else {
          // Downward triangle chevron ▼
          ctx.fillRect(ix - 2, sy, 5, 1);
          ctx.fillRect(ix - 1, sy + 1, 3, 1);
          ctx.fillRect(ix, sy + 2, 1, 1);
        }
      } else {
        ctx.fillStyle = 'rgba(216, 224, 236, 0.3)';
        ctx.fillRect(ix, sy + 1, 1, 1);
      }
    }
  }

  private renderHitboxOverlay(ctx: CanvasRenderingContext2D, f: Fighter): void {
    ctx.save();
    // Exact Hurtbox from shared Hitbox module
    const hurt = getFighterHurtbox(f);
    ctx.strokeStyle = f.invulnTimer > 0 ? '#44d4ff' : '#44ff88';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(hurt.x), Math.round(hurt.y), Math.round(hurt.w), Math.round(hurt.h));

    // Exact Swept Attack Hitbox from shared Hitbox module!
    const atk = getAttackHitbox(f);
    if (atk) {
      ctx.fillStyle = 'rgba(232, 30, 52, 0.34)';
      ctx.fillRect(Math.round(atk.x), Math.round(atk.y), Math.round(atk.w), Math.round(atk.h));
      ctx.strokeStyle = '#ff3344';
      ctx.strokeRect(Math.round(atk.x), Math.round(atk.y), Math.round(atk.w), Math.round(atk.h));
    }

    // Exact Shove Hitbox
    const shove = getShoveHitbox(f);
    if (shove) {
      ctx.fillStyle = 'rgba(246, 214, 122, 0.28)';
      ctx.fillRect(Math.round(shove.x), Math.round(shove.y), Math.round(shove.w), Math.round(shove.h));
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.strokeRect(Math.round(shove.x), Math.round(shove.y), Math.round(shove.w), Math.round(shove.h));
    }

    // Active deflect window halo
    if (f.isInDeflectWindow) {
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.strokeRect(Math.round(hurt.x - 3), Math.round(hurt.y - 2), Math.round(hurt.w + 6), Math.round(hurt.h + 2));
    }
    ctx.restore();
  }
}
