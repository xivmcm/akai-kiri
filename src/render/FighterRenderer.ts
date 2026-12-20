import { FLOOR_Y, Stance } from '../types';
import { Fighter, SlashArc } from '../combat/Fighter';
import { getFighterSprites } from './SpriteGenerator';
import { PALETTE } from './Palette';

interface RigPose {
  hipX: number;
  hipY: number;
  torsoAngle: number;
  headAngle: number;
  hiltX: number;       // Relative to fighter local origin (facing right)
  hiltY: number;
  weaponAngle: number; // Radians, 0 = pointing right
  frontFootX: number;
  frontFootY: number;
  backFootX: number;
  backFootY: number;
  shoveKick: number;   // 0..1 forward kick extension
  twoHanded: boolean;
  offhandX?: number;
  offhandY?: number;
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
  const maxReach = l1 + l2 - 0.2;
  const minReach = Math.abs(l1 - l2) + 0.2;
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

function computePose(f: Fighter): RigPose {
  const breathe = Math.sin(f.animTime * 3.2) * 0.8;
  const stanceOffset = f.stance === 0 ? -3 : f.stance === 2 ? 3 : 0;

  // Base neutral pose
  const pose: RigPose = {
    hipX: 0,
    hipY: -17 + (f.stance === 2 ? 3 : 0) + breathe * 0.4,
    torsoAngle: f.stance === 2 ? 0.14 : 0.05,
    headAngle: 0,
    hiltX: 7,
    hiltY: -24 + stanceOffset + breathe,
    weaponAngle: f.stance === 0 ? -1.15 : f.stance === 1 ? -0.18 : 0.62,
    frontFootX: 6,
    frontFootY: 0,
    backFootX: -6,
    backFootY: 0,
    shoveKick: 0,
    twoHanded: f.weaponId !== 'wakizashi',
  };

  // Walking stride
  if (f.action === 'walk_fwd' || f.action === 'walk_back' || f.action === 'entering') {
    const stride = Math.sin(f.walkCycle) * 6;
    const liftA = Math.max(0, Math.cos(f.walkCycle)) * 2.5;
    const liftB = Math.max(0, -Math.cos(f.walkCycle)) * 2.5;
    pose.frontFootX = 4 + stride;
    pose.frontFootY = -liftA;
    pose.backFootX = -4 - stride;
    pose.backFootY = -liftB;
    pose.hipY += Math.abs(Math.sin(f.walkCycle)) * 1.2;
    pose.torsoAngle += f.action === 'walk_back' ? -0.06 : 0.1;
  }

  // Unsheathing
  if (f.action === 'entering' && !f.bladeDrawn) {
    pose.hiltX = -3;
    pose.hiltY = -17;
    pose.weaponAngle = 2.6;
    pose.twoHanded = false;
    pose.offhandX = -4;
    pose.offhandY = -16;
  } else if (f.action === 'unsheathing') {
    const t = Math.min(1, f.actionTimer / 0.42);
    pose.hiltX = -3 + t * 12;
    pose.hiltY = -17 - t * 8;
    pose.weaponAngle = 2.5 - t * 2.7;
    pose.twoHanded = t > 0.7;
    pose.offhandX = -5;
    pose.offhandY = -16;
  }

  // Windup (holding & feinting)
  if (f.action === 'windup') {
    const t = Math.min(1, f.windupHoldTime / Math.max(0.1, f.weapon.quickWindup));
    const chargeShake = f.isChargedAttack ? Math.sin(f.animTime * 45) * 0.7 : 0;
    pose.torsoAngle = -0.18 * t;
    pose.hipY += 1.5 * t;
    pose.frontFootX = 8;
    pose.backFootX = -8;

    if (f.stance === 0) {
      pose.hiltX = 2 - 5 * t + chargeShake;
      pose.hiltY = -36 - 4 * t;
      pose.weaponAngle = -2.35 - 0.35 * t;
    } else if (f.stance === 1) {
      pose.hiltX = -6 * t + chargeShake;
      pose.hiltY = -24;
      pose.weaponAngle = -2.85;
    } else {
      pose.hiltX = -5 * t + chargeShake;
      pose.hiltY = -15 + 2 * t;
      pose.weaponAngle = 2.55;
    }
  }

  // Active Attack Swing
  if (f.action === 'attack') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    const eased = 1 - Math.pow(1 - t, 3);
    pose.torsoAngle = 0.28 * eased;
    pose.hipX = 4 * eased;
    pose.hipY += 2;
    pose.frontFootX = 10;
    pose.backFootX = -8;

    if (f.stance === 0) {
      pose.hiltX = -2 + 15 * eased;
      pose.hiltY = -37 + 18 * eased;
      pose.weaponAngle = -2.4 + 2.9 * eased;
    } else if (f.stance === 1) {
      pose.hiltX = -4 + 17 * eased;
      pose.hiltY = -23;
      pose.weaponAngle = -1.6 + 1.85 * eased;
    } else {
      pose.hiltX = -2 + 15 * eased;
      pose.hiltY = -14 - 4 * eased;
      pose.weaponAngle = 1.8 - 1.55 * eased;
    }
  }

  // Recovery follow-through
  if (f.action === 'recovery') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.torsoAngle = 0.24 * (1 - t);
    pose.hiltX = 12 - 5 * t;
    pose.hiltY = (f.stance === 0 ? -19 : f.stance === 1 ? -22 : -17) - 2 * t;
    pose.weaponAngle = (f.stance === 0 ? 0.55 : f.stance === 1 ? 0.28 : 0.35) * (1 - t * 0.6);
  }

  // Block & Deflect
  if (f.action === 'block' || f.action === 'deflect_pose') {
    pose.torsoAngle = -0.08;
    pose.hipY += 1.5;
    pose.frontFootX = 8;
    pose.backFootX = -7;
    if (f.stance === 0) {
      pose.hiltX = 8;
      pose.hiltY = -34;
      pose.weaponAngle = -0.35;
    } else if (f.stance === 1) {
      pose.hiltX = 10;
      pose.hiltY = -21;
      pose.weaponAngle = -1.35;
    } else {
      pose.hiltX = 10;
      pose.hiltY = -15;
      pose.weaponAngle = 1.25;
    }
    if (f.action === 'deflect_pose') {
      pose.hiltX += 3;
      pose.weaponAngle -= 0.45;
    }
  }

  // Shove / Kick
  if (f.action === 'shove') {
    const t = Math.sin(Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration)) * Math.PI);
    pose.torsoAngle = -0.18 * t;
    pose.shoveKick = t;
    pose.frontFootX = 5 + 15 * t;
    pose.frontFootY = -14 * t;
    pose.backFootX = -5;
    pose.hiltX = 1;
    pose.hiltY = -25;
    pose.weaponAngle = -1.7;
  }

  // Dash / Roll
  if (f.action === 'dash') {
    pose.torsoAngle = f.dashDir === f.facing ? 0.35 : -0.25;
    pose.hipY += 4;
    pose.frontFootX = 9;
    pose.backFootX = -9;
    pose.hiltX = 3;
    pose.hiltY = -20;
    pose.weaponAngle = 2.4;
  } else if (f.action === 'roll') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.hipY += 9;
    pose.torsoAngle = t * Math.PI * 2;
    pose.hiltX = 2;
    pose.hiltY = -13;
    pose.weaponAngle = 2.6;
  }

  // Stagger / Exhausted
  if (f.action === 'stagger') {
    pose.torsoAngle = -0.34;
    pose.headAngle = -0.25;
    pose.hipX = -3;
    pose.hiltX = -3;
    pose.hiltY = -28;
    pose.weaponAngle = -2.2;
  } else if (f.action === 'exhausted') {
    const pant = Math.sin(f.animTime * 10) * 1.4;
    pose.torsoAngle = 0.28;
    pose.headAngle = 0.25;
    pose.hipY += 3 + pant * 0.5;
    pose.hiltX = 6;
    pose.hiltY = -15 + pant;
    pose.weaponAngle = 1.15;
  }

  // Iaijutsu Prep / Dash / Sheathe
  if (f.action === 'iai_prep') {
    pose.hipY += 6;
    pose.torsoAngle = 0.36;
    pose.frontFootX = 10;
    pose.backFootX = -10;
    pose.hiltX = -2;
    pose.hiltY = -14;
    pose.weaponAngle = 2.95;
    pose.twoHanded = false;
    pose.offhandX = -5;
    pose.offhandY = -14;
  } else if (f.action === 'iai_dash') {
    pose.hipY += 7;
    pose.torsoAngle = 0.48;
    pose.frontFootX = 12;
    pose.backFootX = -12;
    pose.hiltX = 13;
    pose.hiltY = -16;
    pose.weaponAngle = -0.08;
  } else if (f.action === 'iai_sheathe') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    pose.torsoAngle = 0.08;
    pose.hiltX = 8 - 11 * t;
    pose.hiltY = -18 + 2 * t;
    pose.weaponAngle = 0.2 + 2.6 * t;
    pose.twoHanded = false;
    pose.offhandX = -4;
    pose.offhandY = -16;
  }

  // Chiburi (blood flick after victory)
  if (f.action === 'chiburi') {
    const t = Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration));
    if (t < 0.45) {
      const p = t / 0.45;
      pose.hiltX = 8 + 4 * p;
      pose.hiltY = -28 + 12 * p;
      pose.weaponAngle = -1.2 + 2.1 * p;
    } else {
      const p = (t - 0.45) / 0.55;
      pose.hiltX = 12 - 14 * p;
      pose.hiltY = -16;
      pose.weaponAngle = 0.9 + 1.9 * p;
    }
    pose.twoHanded = false;
    pose.offhandX = -5;
    pose.offhandY = -17;
  }

  return pose;
}

export class FighterRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    f: Fighter,
    showStanceIndicator: boolean,
    showHitboxes: boolean
  ): void {
    const sprites = getFighterSprites(f.appearance);

    // 1. Ground contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(6, 5, 10, 0.48)';
    const shadowW = f.action === 'dead' ? 28 : 16;
    const shadowX = f.action === 'dead' ? f.x + f.deathFallDir * 10 : f.x;
    ctx.fillRect(Math.round(shadowX - shadowW / 2), FLOOR_Y, shadowW, 3);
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

    const pose = computePose(f);
    const fx = Math.round(f.x);
    const fy = Math.round(f.y);

    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(f.facing, 1);

    // Subtle white hit flash
    const hipX = pose.hipX;
    const hipY = pose.hipY;

    // Back leg
    this.drawLeg(
      ctx,
      sprites,
      hipX - 2,
      hipY + 2,
      pose.backFootX,
      pose.backFootY,
      f.armor.low,
      true
    );

    // Scabbard (Saya) at left hip
    ctx.save();
    ctx.translate(Math.round(hipX - 4), Math.round(hipY + 1));
    ctx.rotate(2.82);
    ctx.drawImage(sprites.saya, -4, -2);
    ctx.restore();

    // Shoulder joint computed from hip + torso angle
    const torsoLen = 15;
    const shX = hipX + Math.sin(pose.torsoAngle) * torsoLen;
    const shY = hipY - Math.cos(pose.torsoAngle) * torsoLen;

    // Back arm (IK to weapon hilt or scabbard)
    const backTargetX = pose.twoHanded ? pose.hiltX - Math.cos(pose.weaponAngle) * 3 : (pose.offhandX ?? -4);
    const backTargetY = pose.twoHanded ? pose.hiltY - Math.sin(pose.weaponAngle) * 3 : (pose.offhandY ?? -16);
    const backArm = solveTwoBoneIK(shX - 2, shY + 2, backTargetX, backTargetY, 8, 8, 1);
    this.drawArm(ctx, sprites, shX - 2, shY + 2, backArm.ex, backArm.ey, backArm.hx, backArm.hy, f.armor.low);

    // Off-hand wakizashi if dual wielding
    if (f.weaponId === 'wakizashi' && f.bladeDrawn) {
      ctx.save();
      ctx.translate(Math.round(backArm.hx), Math.round(backArm.hy));
      ctx.rotate(pose.weaponAngle + 2.65);
      ctx.drawImage(sprites.weapons.wakizashi, -5, -2);
      ctx.restore();
    }

    // Front leg
    this.drawLeg(
      ctx,
      sprites,
      hipX + 2,
      hipY + 2,
      pose.frontFootX,
      pose.frontFootY,
      f.armor.low,
      false
    );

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

    // Primary weapon (drawn when blade is out or mid-unsheathe)
    if (f.bladeDrawn || f.action === 'unsheathing' || f.action === 'iai_prep' || f.action === 'iai_sheathe') {
      const wepSprite = sprites.weapons[f.weaponId];
      ctx.save();
      ctx.translate(Math.round(pose.hiltX), Math.round(pose.hiltY));
      ctx.rotate(pose.weaponAngle);
      ctx.drawImage(wepSprite, -f.weapon.hiltOffset, -Math.floor(wepSprite.height / 2));

      // Charged attack golden glint at blade tip!
      if (f.action === 'windup' && f.isChargedAttack) {
        const tipX = f.weapon.bladeLength;
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(tipX - 3, -1, 7, 2);
        ctx.fillRect(tipX, -4, 1, 8);
      }

      // Iai prep crimson glint at hilt!
      if (f.action === 'iai_prep') {
        ctx.fillStyle = PALETTE.crimsonGlow;
        ctx.fillRect(-2, -3, 5, 6);
        ctx.fillStyle = PALETTE.sparkWhite;
        ctx.fillRect(0, -1, 2, 2);
      }
      ctx.restore();
    }

    // Front arm (IK to weapon hilt)
    const frontArm = solveTwoBoneIK(shX + 1, shY + 2, pose.hiltX, pose.hiltY, 8, 8, 1);
    this.drawArm(ctx, sprites, shX + 1, shY + 2, frontArm.ex, frontArm.ey, frontArm.hx, frontArm.hy, f.armor.low);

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

    // 5. Diegetic Stance Indicator beside fighter
    if (showStanceIndicator && !f.isEntering) {
      this.renderStanceIndicator(ctx, f);
    }

    // 6. Optional Hitbox & Frame Data overlay (Training mode / Debug)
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
    if (isBack) ctx.globalAlpha = 0.88;
    ctx.translate(Math.round(hx), Math.round(hy));
    ctx.rotate(a1);
    ctx.drawImage(sprites.thigh, -2, 0);
    ctx.restore();

    ctx.save();
    if (isBack) ctx.globalAlpha = 0.88;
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
    armored: boolean
  ): void {
    const a1 = Math.atan2(ey - sy, ex - sx) - Math.PI / 2;
    const a2 = Math.atan2(hy - ey, hx - ex) - Math.PI / 2;

    ctx.save();
    ctx.translate(Math.round(sx), Math.round(sy));
    ctx.rotate(a1);
    ctx.drawImage(sprites.upperArm, -2, 0);
    ctx.restore();

    ctx.save();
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

    // Legs
    ctx.drawImage(sprites.thigh, -4, -14);
    ctx.drawImage(sprites.shin, -4, -6);

    // Torso
    const torso = f.armor.mid ? sprites.torsoArmored : sprites.torsoNoArmor;
    ctx.drawImage(torso, -8, -30);

    // Blood stump if headless or armless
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

    const startA = arc.stance === 0 ? -1.4 : arc.stance === 1 ? -0.75 : 0.95;
    const endA = arc.stance === 0 ? 0.65 : arc.stance === 1 ? 0.6 : -0.65;
    const steps = 14;
    const r = arc.radius;

    // Outer colored crescent pixels
    ctx.globalAlpha = ratio * 0.85;
    ctx.fillStyle = arc.color;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      const thickness = Math.sin(t * Math.PI) * (arc.charged ? 7 : 5) * ratio;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r * 0.68;
      ctx.fillRect(
        Math.round(px - thickness / 2),
        Math.round(py - thickness / 2),
        Math.max(1, Math.round(thickness)),
        Math.max(1, Math.round(thickness))
      );
    }

    // Bright razor core
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    ctx.fillStyle = arc.coreColor;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const a = startA + (endA - startA) * t;
      const px = Math.cos(a) * (r + 1);
      const py = Math.sin(a) * (r + 1) * 0.68;
      ctx.fillRect(Math.round(px - 1), Math.round(py - 1), 2, 2);
    }

    ctx.restore();
  }

  private renderStanceIndicator(ctx: CanvasRenderingContext2D, f: Fighter): void {
    const ix = Math.round(f.x - f.facing * 17);
    const baseY = Math.round(f.y - 31);

    for (let s = 0; s < 3; s++) {
      const sy = baseY + s * 8;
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
                ? PALETTE.ricePaper
                : PALETTE.bloodBright;
        ctx.fillStyle = PALETTE.voidInk;
        ctx.fillRect(ix - 2, sy - 1, 5, 5);
        ctx.fillStyle = col;
        ctx.fillRect(ix - 1, sy, 3, 3);
      } else {
        ctx.fillStyle = 'rgba(216, 224, 236, 0.25)';
        ctx.fillRect(ix, sy + 1, 1, 1);
      }
    }
  }

  private renderHitboxOverlay(ctx: CanvasRenderingContext2D, f: Fighter): void {
    ctx.save();
    // Hurtbox
    ctx.strokeStyle = f.invulnTimer > 0 ? '#44d4ff' : '#44ff88';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(f.x - 8), Math.round(f.y - 38), 16, 38);

    // Active blade hitbox
    if (f.action === 'attack') {
      const reach = f.weapon.reach + (f.isChargedAttack ? 4 : 0);
      const hx = f.facing > 0 ? f.x : f.x - reach;
      const hy = f.y - (f.stance === 0 ? 37 : f.stance === 1 ? 27 : 16);
      ctx.fillStyle = 'rgba(232, 30, 52, 0.32)';
      ctx.fillRect(Math.round(hx), Math.round(hy), Math.round(reach), 12);
      ctx.strokeStyle = '#ff3344';
      ctx.strokeRect(Math.round(hx), Math.round(hy), Math.round(reach), 12);
    }

    // Active deflect window indicator
    if (f.isInDeflectWindow) {
      ctx.strokeStyle = PALETTE.goldBright;
      ctx.strokeRect(Math.round(f.x - 11), Math.round(f.y - 40), 22, 40);
    }
    ctx.restore();
  }
}
