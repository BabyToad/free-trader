/**
 * Seeded pseudo-random number generator
 *
 * Uses Mulberry32 algorithm - fast, good distribution, deterministic.
 * Given the same seed, produces the same sequence of numbers.
 */

import type { RandomSeed } from '../types.js';

export class SeededRandom {
  private state: number;
  readonly seed: RandomSeed;

  constructor(seed: RandomSeed) {
    this.seed = seed;
    this.state = seed;
  }

  /** Get next random float in [0, 1) */
  next(): number {
    // Mulberry32 algorithm
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Get random integer in [min, max] inclusive */
  int(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Get random float in [min, max) */
  float(min: number, max: number): number {
    return this.next() * (max - min) + min;
  }

  /** Return true with given probability (0-1) */
  chance(probability: number): boolean {
    return this.next() < probability;
  }

  /** Pick random element from array */
  pick<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error('Cannot pick from empty array');
    }
    return array[this.int(0, array.length - 1)];
  }

  /** Shuffle array in place (Fisher-Yates) */
  shuffle<T>(array: T[]): T[] {
    for (let i = array.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  /** Pick N random elements without replacement */
  sample<T>(array: T[], n: number): T[] {
    const copy = [...array];
    this.shuffle(copy);
    return copy.slice(0, Math.min(n, copy.length));
  }

  /** Get random value from normal distribution (Box-Muller) */
  normal(mean: number = 0, stdDev: number = 1): number {
    const u1 = this.next();
    const u2 = this.next();
    const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    return mean + z * stdDev;
  }

  /** Clone with same state (for branching simulations) */
  clone(): SeededRandom {
    const clone = new SeededRandom(this.seed);
    clone.state = this.state;
    return clone;
  }

  /** Get current state for serialization */
  getState(): number {
    return this.state;
  }

  /** Restore state from serialization */
  setState(state: number): void {
    this.state = state;
  }
}

/** Create a seed from a string (for named games) */
export function seedFromString(str: string): RandomSeed {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}
