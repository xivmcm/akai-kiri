import { FLOOR_Y, INTERNAL_WIDTH } from '../types';
import { ArenaRenderer } from '../render/Arenas';
import { Fighter } from '../combat/Fighter';
import { FighterRenderer } from '../render/FighterRenderer';
import { buildPlayerAppearance, PALETTE } from '../render/Palette';
import { createArmor } from '../combat/Armor';
import { emptyInput } from '../engine/Input';
import { SaveData } from '../types';

export class MenuBackdrop {
  private arena = new ArenaRenderer();
  private fighterRenderer = new FighterRenderer();
  private hero: Fighter;
  private time = 0;
  private shadowTimer = 4.2;
  private shadowX = -40;
  private shadowActive = false;

  constructor(save: SaveData) {
    this.arena.setArena('moonlit_bridge');
    this.hero = this.createHero(save);
  }

  public syncAppearance(save: SaveData): void {
    this.hero = this.createHero(save);
  }

  private createHero(save: SaveData): Fighter {
    const f = new Fighter({
      id: 'menu_hero',
      name: '',
      isPlayer: true,
      team: 'player',
      x: 332,
      facing: -1,
      weapon: save.equippedWeapon,
      appearance: buildPlayerAppearance(
        save.equippedHaori,
        save.equippedSaya,
        save.equippedSlash,
        save.upgrades.startHelmet
      ),
      armor: createArmor(
        save.upgrades.startHelmet,
        save.upgrades.startCuirass,
        save.upgrades.startKote
      ),
    });
    f.stance = 1;
    f.bladeDrawn = true;
    return f;
  }

  public update(dt: number): void {
    this.time += dt;
    this.arena.update(dt);
    // Subtle rhythmic wind gusts making the scarf ripple dramatically
    const gust = -30 + Math.sin(this.time * 1.4) * 16;
    this.hero.update(dt, emptyInput(), gust, this.time);

    // Periodic mysterious dark silhouette bird / ninja shadow crossing the moon!
    if (!this.shadowActive) {
      this.shadowTimer -= dt;
      if (this.shadowTimer <= 0) {
        this.shadowActive = true;
        this.shadowX = -30;
        this.shadowTimer = 5.5 + Math.random() * 5;
      }
    } else {
      this.shadowX += 190 * dt;
      if (this.shadowX > INTERNAL_WIDTH + 40) {
        this.shadowActive = false;
      }
    }
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const gentleCam = Math.sin(this.time * 0.35) * 10;
    this.arena.renderBackground(ctx, gentleCam);

    // Silhouette shadow darting across the sky
    if (this.shadowActive) {
      ctx.fillStyle = PALETTE.voidInk;
      const sx = Math.round(this.shadowX);
      const sy = Math.round(78 + Math.sin(this.time * 9) * 5);
      ctx.fillRect(sx, sy, 8, 2);
      ctx.fillRect(sx + 2, sy - 2, 4, 2);
      ctx.fillRect(sx - 4, sy + 1, 5, 1);
    }

    // Lone samurai standing vigilant on right third of screen (balancing left menu!)
    this.fighterRenderer.render(ctx, this.hero, false, false);
    this.arena.renderForeground(ctx, gentleCam);

    // Subtle dark gradient veil on left side so menu calligraphy pops with razor contrast
    const grad = ctx.createLinearGradient(0, 0, 265, 0);
    grad.addColorStop(0, 'rgba(9, 8, 13, 0.88)');
    grad.addColorStop(0.68, 'rgba(9, 8, 13, 0.56)');
    grad.addColorStop(1, 'rgba(9, 8, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 265, FLOOR_Y + 46);
  }
}
