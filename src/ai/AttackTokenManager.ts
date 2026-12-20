import { Difficulty } from '../types';
import { Fighter } from '../combat/Fighter';

interface TokenSlot {
  fighterId: string;
  remaining: number;
}

export class AttackTokenManager {
  private tokens: TokenSlot[] = [];
  private staggerCooldown = 0; // Ensures even 2 attackers on Kensei NEVER hit on the exact same frame

  public reset(): void {
    this.tokens = [];
    this.staggerCooldown = 0;
  }

  public maxTokensFor(difficulty: Difficulty): number {
    return difficulty === 'kensei' ? 2 : 1;
  }

  public update(dt: number, livingEnemies: Fighter[], player: Fighter, difficulty: Difficulty): void {
    if (this.staggerCooldown > 0) {
      this.staggerCooldown = Math.max(0, this.staggerCooldown - dt);
    }

    const aliveIds = new Set(livingEnemies.filter((e) => !e.isEntering).map((e) => e.id));

    // Prune expired or dead token holders
    for (let i = this.tokens.length - 1; i >= 0; i--) {
      this.tokens[i].remaining -= dt;
      if (this.tokens[i].remaining <= 0 || !aliveIds.has(this.tokens[i].fighterId)) {
        this.tokens.splice(i, 1);
      }
    }

    // Assign new token if slot free and stagger cooldown elapsed
    const maxTokens = this.maxTokensFor(difficulty);
    if (this.tokens.length < maxTokens && this.staggerCooldown <= 0) {
      const candidates = livingEnemies
        .filter((e) => !e.isEntering && e.action !== 'stagger' && e.action !== 'exhausted')
        .filter((e) => !this.hasToken(e.id));

      if (candidates.length > 0) {
        // Prefer closest enemy to player
        candidates.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
        const chosen = candidates[0];
        this.tokens.push({
          fighterId: chosen.id,
          remaining: 1.6 + Math.random() * 1.1,
        });
        this.staggerCooldown = difficulty === 'kensei' ? 0.55 : 0.35;
      }
    }
  }

  public hasToken(fighterId: string): boolean {
    return this.tokens.some((t) => t.fighterId === fighterId);
  }

  public releaseToken(fighterId: string): void {
    this.tokens = this.tokens.filter((t) => t.fighterId !== fighterId);
  }
}
