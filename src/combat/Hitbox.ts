import { Fighter } from './Fighter';

export interface RectBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function rectsIntersect(a: RectBox, b: RectBox): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * Single source of truth for fighter hurtbox.
 * Dynamically crouches during roll / iai_dash / low stance.
 */
export function getFighterHurtbox(f: Fighter): RectBox {
  const isLowBody = f.action === 'roll' || f.action === 'iai_dash';
  const h = isLowBody ? 24 : 38;
  return {
    x: f.x - 8,
    y: f.y - h,
    w: 16,
    h,
  };
}

/**
 * Single source of truth for active blade strike hitbox.
 * Sweeps smoothly along the blade arc in sync with swing progress `t`
 * so the visual blade, slash arc, and red collision box always agree 100%!
 */
export function getAttackHitbox(f: Fighter): RectBox | null {
  if (f.action !== 'attack') return null;

  const t = Math.max(0, Math.min(1, f.actionTimer / Math.max(0.05, f.actionDuration)));
  // First 10% is the violent forward acceleration out of windup; 10%..92% is the active cutting arc
  if (t < 0.08 || t > 0.94) return null;

  const sweepProgress = Math.min(1, (t - 0.08) / 0.55);
  const fullReach = f.weapon.reach + (f.isChargedAttack ? 5 : 0);
  const currentReach = f.weapon.minHitX + (fullReach - f.weapon.minHitX) * (0.55 + 0.45 * sweepProgress);
  const nearX = f.weapon.minHitX;
  const width = Math.max(12, currentReach - nearX);

  // Vertical Y band follows the actual sweeping blade trajectory per stance!
  let topY: number;
  let height: number;
  if (f.stance === 0) {
    // High downward Kesa-giri: sweeps from overhead (-40) down across shoulder/chest (-16)
    const sweepY = -40 + sweepProgress * 12;
    topY = f.y + sweepY;
    height = 18;
  } else if (f.stance === 1) {
    // Mid horizontal slash / thrust: centered on torso (-28..-14)
    topY = f.y - 29;
    height = 16;
  } else {
    // Low upward/sweeping strike: sweeps from shin (-14) up to waist (-22)
    const sweepY = -15 - sweepProgress * 6;
    topY = f.y + sweepY;
    height = 15;
  }

  const x = f.facing > 0 ? f.x + nearX : f.x - nearX - width;
  return { x, y: topY, w: width, h: height };
}

/**
 * Single source of truth for Shove / Push-Kick hitbox.
 */
export function getShoveHitbox(f: Fighter): RectBox | null {
  if (f.action !== 'shove') return null;
  if (f.actionTimer < 0.05 || f.actionTimer > 0.19) return null;
  const w = 26;
  const x = f.facing > 0 ? f.x + 2 : f.x - 2 - w;
  return {
    x,
    y: f.y - 28,
    w,
    h: 22,
  };
}
