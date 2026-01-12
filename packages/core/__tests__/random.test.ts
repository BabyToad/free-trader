/**
 * Unit tests for SeededRandom
 *
 * Tests: determinism, distributions, utility functions
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { SeededRandom, seedFromString } from '../src/utils/random.js';

describe('SeededRandom', () => {
  describe('determinism', () => {
    it('produces the same sequence with the same seed', () => {
      const rng1 = new SeededRandom(12345);
      const rng2 = new SeededRandom(12345);

      const seq1 = Array.from({ length: 10 }, () => rng1.next());
      const seq2 = Array.from({ length: 10 }, () => rng2.next());

      expect(seq1).toEqual(seq2);
    });

    it('produces different sequences with different seeds', () => {
      const rng1 = new SeededRandom(12345);
      const rng2 = new SeededRandom(54321);

      const seq1 = Array.from({ length: 10 }, () => rng1.next());
      const seq2 = Array.from({ length: 10 }, () => rng2.next());

      expect(seq1).not.toEqual(seq2);
    });

    it('stores the seed for reference', () => {
      const rng = new SeededRandom(42);
      expect(rng.seed).toBe(42);
    });
  });

  describe('next()', () => {
    it('returns values in [0, 1)', () => {
      const rng = new SeededRandom(12345);

      for (let i = 0; i < 1000; i++) {
        const val = rng.next();
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThan(1);
      }
    });

    it('produces approximately uniform distribution', () => {
      const rng = new SeededRandom(12345);
      const buckets = [0, 0, 0, 0, 0]; // 5 buckets for [0-0.2), [0.2-0.4), etc.

      for (let i = 0; i < 10000; i++) {
        const val = rng.next();
        const bucket = Math.min(4, Math.floor(val * 5));
        buckets[bucket]++;
      }

      // Each bucket should have roughly 2000 values (20% of 10000)
      // Allow 15% tolerance
      for (const count of buckets) {
        expect(count).toBeGreaterThan(1700);
        expect(count).toBeLessThan(2300);
      }
    });
  });

  describe('int(min, max)', () => {
    it('returns integers in [min, max] inclusive', () => {
      const rng = new SeededRandom(12345);

      for (let i = 0; i < 100; i++) {
        const val = rng.int(1, 6);
        expect(Number.isInteger(val)).toBe(true);
        expect(val).toBeGreaterThanOrEqual(1);
        expect(val).toBeLessThanOrEqual(6);
      }
    });

    it('can return min and max values', () => {
      const rng = new SeededRandom(12345);
      const values = new Set<number>();

      for (let i = 0; i < 1000; i++) {
        values.add(rng.int(1, 3));
      }

      expect(values.has(1)).toBe(true);
      expect(values.has(2)).toBe(true);
      expect(values.has(3)).toBe(true);
    });
  });

  describe('float(min, max)', () => {
    it('returns floats in [min, max)', () => {
      const rng = new SeededRandom(12345);

      for (let i = 0; i < 100; i++) {
        const val = rng.float(5, 10);
        expect(val).toBeGreaterThanOrEqual(5);
        expect(val).toBeLessThan(10);
      }
    });
  });

  describe('chance(probability)', () => {
    it('returns true approximately probability% of the time', () => {
      const rng = new SeededRandom(12345);
      let trueCount = 0;

      for (let i = 0; i < 10000; i++) {
        if (rng.chance(0.3)) trueCount++;
      }

      // Expect roughly 30% true, allow 5% tolerance
      expect(trueCount).toBeGreaterThan(2500);
      expect(trueCount).toBeLessThan(3500);
    });

    it('returns false for 0 probability', () => {
      const rng = new SeededRandom(12345);

      for (let i = 0; i < 100; i++) {
        expect(rng.chance(0)).toBe(false);
      }
    });

    it('returns true for 1 probability', () => {
      const rng = new SeededRandom(12345);

      for (let i = 0; i < 100; i++) {
        expect(rng.chance(1)).toBe(true);
      }
    });
  });

  describe('pick(array)', () => {
    it('picks elements from array', () => {
      const rng = new SeededRandom(12345);
      const items = ['a', 'b', 'c', 'd'];

      for (let i = 0; i < 100; i++) {
        const picked = rng.pick(items);
        expect(items).toContain(picked);
      }
    });

    it('throws on empty array', () => {
      const rng = new SeededRandom(12345);
      expect(() => rng.pick([])).toThrow('Cannot pick from empty array');
    });

    it('picks all elements eventually', () => {
      const rng = new SeededRandom(12345);
      const items = ['a', 'b', 'c'];
      const picked = new Set<string>();

      for (let i = 0; i < 100; i++) {
        picked.add(rng.pick(items));
      }

      expect(picked.size).toBe(3);
    });
  });

  describe('shuffle(array)', () => {
    it('shuffles array in place', () => {
      const rng = new SeededRandom(12345);
      const original = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const arr = [...original];

      rng.shuffle(arr);

      expect(arr).not.toEqual(original); // Very unlikely to be same order
      expect([...arr].sort((a, b) => a - b)).toEqual(original); // Contains same elements
    });

    it('is deterministic', () => {
      const arr1 = [1, 2, 3, 4, 5];
      const arr2 = [1, 2, 3, 4, 5];

      new SeededRandom(12345).shuffle(arr1);
      new SeededRandom(12345).shuffle(arr2);

      expect(arr1).toEqual(arr2);
    });
  });

  describe('sample(array, n)', () => {
    it('returns n unique elements', () => {
      const rng = new SeededRandom(12345);
      const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const sampled = rng.sample(items, 3);

      expect(sampled.length).toBe(3);
      expect(new Set(sampled).size).toBe(3); // All unique
      for (const item of sampled) {
        expect(items).toContain(item);
      }
    });

    it('does not modify original array', () => {
      const rng = new SeededRandom(12345);
      const original = [1, 2, 3, 4, 5];
      const copy = [...original];

      rng.sample(original, 3);

      expect(original).toEqual(copy);
    });

    it('returns at most array length elements', () => {
      const rng = new SeededRandom(12345);
      const items = [1, 2, 3];
      const sampled = rng.sample(items, 10);

      expect(sampled.length).toBe(3);
    });
  });

  describe('normal(mean, stdDev)', () => {
    it('produces values centered around mean', () => {
      const rng = new SeededRandom(12345);
      let sum = 0;

      for (let i = 0; i < 10000; i++) {
        sum += rng.normal(100, 10);
      }

      const mean = sum / 10000;
      expect(mean).toBeGreaterThan(98);
      expect(mean).toBeLessThan(102);
    });

    it('defaults to mean=0, stdDev=1', () => {
      const rng = new SeededRandom(12345);
      let sum = 0;

      for (let i = 0; i < 10000; i++) {
        sum += rng.normal();
      }

      const mean = sum / 10000;
      expect(mean).toBeGreaterThan(-0.1);
      expect(mean).toBeLessThan(0.1);
    });
  });

  describe('clone()', () => {
    it('creates independent copy with same state', () => {
      const rng = new SeededRandom(12345);
      rng.next();
      rng.next(); // Advance state

      const clone = rng.clone();

      // Both should produce same values from this point
      expect(rng.next()).toBe(clone.next());
      expect(rng.next()).toBe(clone.next());
    });

    it('clone is independent', () => {
      const rng = new SeededRandom(12345);
      const clone = rng.clone();

      // Advance original
      rng.next();
      rng.next();

      // Clone should still be at original state
      const cloneValue = clone.next();
      const newRng = new SeededRandom(12345);
      expect(cloneValue).toBe(newRng.next());
    });
  });

  describe('getState() / setState()', () => {
    it('can save and restore state', () => {
      const rng = new SeededRandom(12345);
      rng.next();
      rng.next();

      const state = rng.getState();
      const nextThree = [rng.next(), rng.next(), rng.next()];

      rng.setState(state);
      const restoredThree = [rng.next(), rng.next(), rng.next()];

      expect(nextThree).toEqual(restoredThree);
    });
  });
});

describe('seedFromString()', () => {
  it('produces consistent seeds from strings', () => {
    expect(seedFromString('hello')).toBe(seedFromString('hello'));
  });

  it('produces different seeds for different strings', () => {
    expect(seedFromString('hello')).not.toBe(seedFromString('world'));
  });

  it('produces non-negative seeds', () => {
    expect(seedFromString('test')).toBeGreaterThanOrEqual(0);
    expect(seedFromString('')).toBeGreaterThanOrEqual(0);
    expect(seedFromString('a very long string with many characters')).toBeGreaterThanOrEqual(0);
  });
});
