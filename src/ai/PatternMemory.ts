import { Stance } from '../types';

interface AttackRecord {
  stance: Stance;
  isShove: boolean;
  timestamp: number;
}

export class PatternMemory {
  private readonly maxHistory = 6;
  private history: AttackRecord[] = [];

  public reset(): void {
    this.history = [];
  }

  public recordPlayerAction(stance: Stance, isShove: boolean, time: number): void {
    this.history.push({ stance, isShove, timestamp: time });
    if (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  public getPredictedStance(): { stance: Stance; confidence: number } | null {
    const strikes = this.history.filter((h) => !h.isShove);
    if (strikes.length < 3) return null;

    const counts: [number, number, number] = [0, 0, 0];
    for (const r of strikes) {
      counts[r.stance]++;
    }

    let bestStance: Stance = 1;
    let bestCount = counts[1];
    if (counts[0] > bestCount) {
      bestStance = 0;
      bestCount = counts[0];
    }
    if (counts[2] > bestCount) {
      bestStance = 2;
      bestCount = counts[2];
    }

    const ratio = bestCount / strikes.length;
    if (ratio >= 0.55) {
      return { stance: bestStance, confidence: ratio };
    }
    return null;
  }

  public isShoveSpam(): boolean {
    if (this.history.length < 3) return false;
    const recent = this.history.slice(-4);
    const shoves = recent.filter((r) => r.isShove).length;
    return shoves >= 2;
  }
}
