import { ArmorState, GameMode, INTERNAL_HEIGHT, INTERNAL_WIDTH, Language } from '../types';
import { Fighter } from '../combat/Fighter';
import { PALETTE } from '../render/Palette';
import { t } from '../i18n/translations';

export interface HUDState {
  mode: GameMode;
  language: Language;
  cinemaMode: boolean;
  showFrameData: boolean;
  fps: number;
  floor: number;
  kills: number;
  combo: number;
  sealsEarned: number;
  p1Rounds: number;
  p2Rounds: number;
  bossIndex: number;
  bossTotal: number;
  announcement: string;
  announcementSub: string;
  announcementTimer: number;
}

export class HUDRenderer {
  public render(
    ctx: CanvasRenderingContext2D,
    player: Fighter,
    opponents: Fighter[],
    hud: HUDState,
    time: number
  ): void {
    // 1. Cinematic center announcements (ROUND 1, FIGHT!, PHASE II!, FLOOR CLEARED)
    if (hud.announcementTimer > 0 && hud.announcement) {
      const alpha = Math.min(1, hud.announcementTimer * 2.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(10, 9, 14, 0.72)';
      ctx.fillRect(0, 86, INTERNAL_WIDTH, 38);
      ctx.fillStyle = PALETTE.goldMid;
      ctx.fillRect(80, 86, INTERNAL_WIDTH - 160, 1);
      ctx.fillRect(80, 123, INTERNAL_WIDTH - 160, 1);

      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.warmIvory;
      ctx.font = 'bold 14px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(hud.announcement, INTERNAL_WIDTH / 2, 105);

      if (hud.announcementSub) {
        ctx.fillStyle = PALETTE.crimsonGlow;
        ctx.font = 'bold 8px "JetBrains Mono", monospace';
        ctx.fillText(hud.announcementSub, INTERNAL_WIDTH / 2, 118);
      }
      ctx.restore();
    }

    // Cinema mode hides all HUD bars for pure Kurosawa aesthetic
    if (hud.cinemaMode) return;

    // 2. Player 1 Diegetic Top-Left Cluster
    this.drawFighterBars(ctx, player, 12, 12, false, hud.language, time);

    // 3. Duel / Boss Opponent Top-Right Cluster
    const activeBoss = opponents.find((o) => o.isBoss && o.isAlive);
    const singleRival =
      hud.mode === 'duel_ai' || hud.mode === 'duel_pvp' || hud.mode === 'training'
        ? opponents[0]
        : activeBoss;

    if (singleRival) {
      this.drawFighterBars(ctx, singleRival, INTERNAL_WIDTH - 122, 12, true, hud.language, time);
    }

    // 4. Mode-specific Top-Center Medallion
    ctx.save();
    ctx.textAlign = 'center';
    if (hud.mode === 'pagoda') {
      this.drawPill(ctx, INTERNAL_WIDTH / 2 - 58, 10, 116, 15);
      ctx.fillStyle = PALETTE.goldBright;
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.fillText(
        `${t(hud.language, 'hud.floor')} ${hud.floor}  •  ${t(hud.language, 'hud.seals')} +${hud.sealsEarned}`,
        INTERNAL_WIDTH / 2,
        20
      );
    } else if (hud.mode === 'horde') {
      this.drawPill(ctx, INTERNAL_WIDTH / 2 - 68, 10, 136, 15);
      ctx.fillStyle = PALETTE.ricePaper;
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.fillText(
        `${t(hud.language, 'hud.kills')}: ${hud.kills}   ${t(hud.language, 'hud.combo')}: x${hud.combo}`,
        INTERNAL_WIDTH / 2,
        20
      );
    } else if (hud.mode === 'duel_ai' || hud.mode === 'duel_pvp') {
      this.drawPill(ctx, INTERNAL_WIDTH / 2 - 34, 10, 68, 15);
      // Round victory pips (first to 3)
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i < hud.p1Rounds ? PALETTE.crimsonGlow : '#332d38';
        ctx.fillRect(INTERNAL_WIDTH / 2 - 26 + i * 7, 15, 5, 5);
        ctx.fillStyle = i < hud.p2Rounds ? PALETTE.goldBright : '#332d38';
        ctx.fillRect(INTERNAL_WIDTH / 2 + 8 + i * 7, 15, 5, 5);
      }
    } else if (hud.mode === 'boss_rush') {
      this.drawPill(ctx, INTERNAL_WIDTH / 2 - 54, 10, 108, 15);
      ctx.fillStyle = PALETTE.crimsonGlow;
      ctx.font = 'bold 8px "JetBrains Mono", monospace';
      ctx.fillText(
        `BOSS ${hud.bossIndex + 1} / ${hud.bossTotal}`,
        INTERNAL_WIDTH / 2,
        20
      );
    }
    ctx.restore();

    // 5. Training Mode Live Frame Data & State Inspector (Bottom-Left)
    if (hud.mode === 'training' && hud.showFrameData) {
      this.drawFrameDataPanel(ctx, player, opponents[0]);
    }

    // 6. Subtle controls legend bottom-left (non-training, non-cinema)
    if (hud.mode !== 'training') {
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(236, 228, 208, 0.36)';
      ctx.font = '7px "JetBrains Mono", monospace';
      const hint =
        hud.language === 'ru'
          ? 'A/D шаг  W/S стойка  J/ЛКМ удар  K/ПКМ блок  E толчок  SPACE рывок  Q иай  ESC пауза'
          : 'A/D move  W/S stance  J/LMB cut  K/RMB deflect  E shove  SPACE dash  Q iai  ESC pause';
      ctx.fillText(hint, 8, INTERNAL_HEIGHT - 6);
      ctx.restore();
    }

    // 7. Subtle FPS badge bottom-right
    ctx.save();
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(216, 224, 236, 0.42)';
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.fillText(`${hud.fps} FPS`, INTERNAL_WIDTH - 8, INTERNAL_HEIGHT - 6);
    ctx.restore();
  }

  private drawFighterBars(
    ctx: CanvasRenderingContext2D,
    f: Fighter,
    x: number,
    y: number,
    alignRight: boolean,
    lang: Language,
    time: number
  ): void {
    const w = 110;
    ctx.save();

    // Nameplate
    ctx.fillStyle = PALETTE.ricePaper;
    ctx.font = 'bold 8px "JetBrains Mono", monospace';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillText(f.name.toUpperCase(), alignRight ? x + w : x, y + 6);

    // Boss Multi-Phase HP Pips beside name (only for multi-phase bosses, never infinite training dummy)
    if (f.maxHp > 1 && f.maxHp <= 10) {
      for (let i = 0; i < f.maxHp; i++) {
        const px = alignRight ? x + i * 7 : x + w - (i + 1) * 7;
        ctx.fillStyle = i < f.hp ? PALETTE.crimsonGlow : '#2b242c';
        ctx.fillRect(px, y + 1, 5, 5);
      }
    }

    // Thin Gold Stamina Bar
    const stamY = y + 9;
    ctx.fillStyle = 'rgba(10, 9, 14, 0.85)';
    ctx.fillRect(x, stamY, w, 5);
    ctx.fillStyle = '#2d262b';
    ctx.fillRect(x + 1, stamY + 1, w - 2, 3);

    const stamFrac = Math.max(0, Math.min(1, f.stamina / Math.max(1, f.maxStamina)));
    const stamW = Math.round((w - 2) * stamFrac);
    const stamColor =
      f.action === 'exhausted'
        ? PALETTE.bloodBright
        : stamFrac < 0.25
          ? PALETTE.emberOrange
          : PALETTE.goldMid;
    ctx.fillStyle = stamColor;
    if (alignRight) {
      ctx.fillRect(x + w - 1 - stamW, stamY + 1, stamW, 3);
    } else {
      ctx.fillRect(x + 1, stamY + 1, stamW, 3);
    }

    // Crimson Katana-Shaped Ki Focus Meter
    const kiY = y + 17;
    const kiFrac = Math.max(0, Math.min(1, f.ki / f.maxKi));
    const iaiReady = f.ki >= f.iaiCost;

    // Hilt + Tsuba
    const hiltX = alignRight ? x + w - 12 : x;
    ctx.fillStyle = '#1d1924';
    ctx.fillRect(hiltX, kiY + 1, 10, 3);
    ctx.fillStyle = PALETTE.goldMid;
    ctx.fillRect(alignRight ? hiltX - 2 : hiltX + 10, kiY, 2, 5);

    // Blade body container
    const bladeX = alignRight ? x : x + 13;
    const bladeW = w - 13;
    ctx.fillStyle = 'rgba(10, 9, 14, 0.85)';
    ctx.fillRect(bladeX, kiY + 1, bladeW, 3);

    const fillW = Math.round(bladeW * kiFrac);
    const pulse = iaiReady && Math.sin(time * 12) > 0;
    ctx.fillStyle = pulse ? PALETTE.sparkWhite : iaiReady ? PALETTE.crimsonGlow : PALETTE.bloodBright;
    if (alignRight) {
      ctx.fillRect(bladeX + bladeW - fillW, kiY + 1, fillW, 3);
    } else {
      ctx.fillRect(bladeX, kiY + 1, fillW, 3);
    }

    // 3-Zone Armor Integrity Icons (Kabuto / Do / Kote)
    this.drawArmorIcons(ctx, f.armor, alignRight ? x + w - 34 : x, y + 25);

    // Iai Ready Callout for Player
    if (f.isPlayer && iaiReady) {
      ctx.fillStyle = pulse ? PALETTE.goldBright : PALETTE.crimsonGlow;
      ctx.font = 'bold 7px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(t(lang, 'hud.iai_ready'), x + 38, y + 31);
    }

    ctx.restore();
  }

  private drawArmorIcons(ctx: CanvasRenderingContext2D, armor: ArmorState, x: number, y: number): void {
    const pieces = [
      { active: armor.high, label: 'H' },
      { active: armor.mid, label: 'M' },
      { active: armor.low, label: 'L' },
    ];
    for (let i = 0; i < 3; i++) {
      const px = x + i * 11;
      const on = pieces[i].active;
      ctx.fillStyle = 'rgba(10, 9, 14, 0.85)';
      ctx.fillRect(px, y, 9, 9);
      ctx.fillStyle = on ? PALETTE.steelBright : '#2a2733';
      ctx.fillRect(px + 1, y + 1, 7, 7);
      if (on) {
        ctx.fillStyle = PALETTE.goldMid;
        ctx.fillRect(px + 2, y + 2, 5, 1);
      } else {
        // Cracked X mark
        ctx.fillStyle = '#4f3a42';
        ctx.fillRect(px + 3, y + 3, 3, 3);
      }
    }
  }

  private drawPill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    ctx.fillStyle = 'rgba(10, 9, 14, 0.82)';
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    ctx.fillStyle = 'rgba(207, 160, 66, 0.45)';
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), 1);
    ctx.fillRect(Math.round(x), Math.round(y + h - 1), Math.round(w), 1);
  }

  private drawFrameDataPanel(ctx: CanvasRenderingContext2D, p: Fighter, dummy?: Fighter): void {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 9, 14, 0.84)';
    ctx.fillRect(8, INTERNAL_HEIGHT - 46, 212, 38);
    ctx.fillStyle = PALETTE.goldMid;
    ctx.fillRect(8, INTERNAL_HEIGHT - 46, 212, 1);

    ctx.fillStyle = PALETTE.ricePaper;
    ctx.font = '7px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';

    const w = p.weapon;
    const startupF = Math.round(w.quickWindup * 60);
    const activeF = Math.round(w.activeTime * 60);
    const recovF = Math.round(w.recoveryTime * 60);
    const deflectMs = Math.round((0.14 + w.deflectWindowBonus) * 1000);

    ctx.fillText(
      `P1: ${p.action.toUpperCase()} | STANCE:${p.stance} | FRAME:${Math.round(p.actionTimer * 60)}f`,
      13,
      INTERNAL_HEIGHT - 34
    );
    ctx.fillStyle = PALETTE.goldBright;
    ctx.fillText(
      `STARTUP:${startupF}f  ACTIVE:${activeF}f  RECOV:${recovF}f  DEFLECT:${deflectMs}ms`,
      13,
      INTERNAL_HEIGHT - 23
    );
    if (dummy) {
      ctx.fillStyle = PALETTE.mistAsh;
      ctx.fillText(
        `DUMMY: ${dummy.action.toUpperCase()} | DIST:${Math.round(Math.abs(dummy.x - p.x))}px | REACH:${w.reach}px`,
        13,
        INTERNAL_HEIGHT - 13
      );
    }
    ctx.restore();
  }
}
