/**
 * Credit Score System Tests
 *
 * Tests for the FICO-like credit scoring system.
 */

import { describe, test, expect } from 'vitest';
import {
  createInitialCreditProfile,
  calculateCreditScore,
  getCreditTier,
  recordCreditEvent,
  recordInquiry,
  getScoreBreakdown,
} from '../src/finance/credit.js';
import type { CreditProfile, CreditEvent, CreditInquiry } from '../src/types.js';
import {
  STARTING_CREDIT_SCORE,
  CREDIT_TIERS,
  CREDIT_SCORE_IMPACTS,
} from '../src/data/loader.js';

describe('Credit Score System', () => {
  describe('createInitialCreditProfile', () => {
    test('starts at 650 (Fair tier)', () => {
      const profile = createInitialCreditProfile(0);
      expect(profile.score).toBe(650);
      expect(profile.tier).toBe('fair');
    });

    test('has empty history and inquiries', () => {
      const profile = createInitialCreditProfile(0);
      expect(profile.history).toHaveLength(0);
      expect(profile.inquiries).toHaveLength(0);
      expect(profile.bankruptcies).toHaveLength(0);
    });

    test('sets lastUpdated to creation time', () => {
      const profile = createInitialCreditProfile(100);
      expect(profile.lastUpdated).toBe(100);
    });

    test('has no oldest account date initially', () => {
      const profile = createInitialCreditProfile(0);
      expect(profile.oldestAccountDate).toBeNull();
    });
  });

  describe('getCreditTier', () => {
    test('750+ is excellent', () => {
      expect(getCreditTier(750)).toBe('excellent');
      expect(getCreditTier(800)).toBe('excellent');
      expect(getCreditTier(850)).toBe('excellent');
    });

    test('700-749 is good', () => {
      expect(getCreditTier(700)).toBe('good');
      expect(getCreditTier(725)).toBe('good');
      expect(getCreditTier(749)).toBe('good');
    });

    test('650-699 is fair', () => {
      expect(getCreditTier(650)).toBe('fair');
      expect(getCreditTier(675)).toBe('fair');
      expect(getCreditTier(699)).toBe('fair');
    });

    test('550-649 is poor', () => {
      expect(getCreditTier(550)).toBe('poor');
      expect(getCreditTier(600)).toBe('poor');
      expect(getCreditTier(649)).toBe('poor');
    });

    test('below 550 is very_poor', () => {
      expect(getCreditTier(300)).toBe('very_poor');
      expect(getCreditTier(400)).toBe('very_poor');
      expect(getCreditTier(549)).toBe('very_poor');
    });
  });

  describe('calculateCreditScore', () => {
    test('returns starting score for new profile', () => {
      const profile = createInitialCreditProfile(0);
      const score = calculateCreditScore(profile, 0);
      expect(score).toBe(STARTING_CREDIT_SCORE);
    });

    test('increases with on-time payments', () => {
      const profile = createInitialCreditProfile(0);
      profile.history.push({
        time: 168,
        type: 'payment_on_time',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });
      const score = calculateCreditScore(profile, 0);
      expect(score).toBeGreaterThan(STARTING_CREDIT_SCORE);
    });

    test('decreases with late payments', () => {
      const profile = createInitialCreditProfile(0);
      profile.history.push({
        time: 168,
        type: 'payment_late',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });
      const score = calculateCreditScore(profile, 0);
      expect(score).toBeLessThan(STARTING_CREDIT_SCORE);
    });

    test('decreases more with missed payments', () => {
      const profile = createInitialCreditProfile(0);
      profile.history.push({
        time: 168,
        type: 'payment_missed',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });
      const score = calculateCreditScore(profile, 0);
      expect(score).toBeLessThan(STARTING_CREDIT_SCORE - 10); // More than late payment
    });

    test('default severely damages score', () => {
      const profile = createInitialCreditProfile(0);
      profile.history.push({
        time: 168,
        type: 'default',
        amount: 1000,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });
      const score = calculateCreditScore(profile, 0);
      expect(score).toBeLessThan(STARTING_CREDIT_SCORE - 50);
    });

    test('payoff improves score', () => {
      const profile = createInitialCreditProfile(0);
      profile.history.push({
        time: 168,
        type: 'payoff',
        amount: 1000,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });
      const score = calculateCreditScore(profile, 0);
      expect(score).toBeGreaterThan(STARTING_CREDIT_SCORE);
    });

    test('clamps between 300 and 850', () => {
      // Test lower bound
      const profileLow = createInitialCreditProfile(0);
      for (let i = 0; i < 10; i++) {
        profileLow.history.push({
          time: i * 168,
          type: 'default',
          amount: 10000,
          lenderId: 'counters_guild',
          loanId: `loan_${i}`,
        });
      }
      expect(calculateCreditScore(profileLow, 0)).toBeGreaterThanOrEqual(300);

      // Test upper bound
      const profileHigh = createInitialCreditProfile(0);
      for (let i = 0; i < 100; i++) {
        profileHigh.history.push({
          time: i * 168,
          type: 'payment_on_time',
          amount: 100,
          lenderId: 'counters_guild',
          loanId: `loan_${i}`,
        });
      }
      expect(calculateCreditScore(profileHigh, 0)).toBeLessThanOrEqual(850);
    });

    test('accounts for utilization ratio', () => {
      const profile = createInitialCreditProfile(0);
      // Add some history so utilization affects score
      profile.history.push({
        time: 0,
        type: 'payment_on_time',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      });

      // Low utilization should not hurt score
      const scoreLowUtil = calculateCreditScore(profile, 0.1);

      // High utilization should hurt score
      const scoreHighUtil = calculateCreditScore(profile, 0.9);

      expect(scoreHighUtil).toBeLessThan(scoreLowUtil);
    });

    test('recent inquiries reduce score', () => {
      const profile = createInitialCreditProfile(0);
      profile.inquiries.push({
        time: 0,
        lenderId: 'counters_guild',
        approved: true,
      });
      profile.inquiries.push({
        time: 1,
        lenderId: 'counters_guild',
        approved: true,
      });

      const score = calculateCreditScore(profile, 0);
      expect(score).toBeLessThan(STARTING_CREDIT_SCORE);
    });
  });

  describe('recordCreditEvent', () => {
    test('adds event to history', () => {
      const profile = createInitialCreditProfile(0);
      const event: CreditEvent = {
        time: 168,
        type: 'payment_on_time',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      };

      recordCreditEvent(profile, event, 168);

      expect(profile.history).toContain(event);
    });

    test('recalculates score after event', () => {
      const profile = createInitialCreditProfile(0);
      const initialScore = profile.score;

      const event: CreditEvent = {
        time: 168,
        type: 'payment_on_time',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      };

      recordCreditEvent(profile, event, 168);

      expect(profile.score).not.toBe(initialScore);
    });

    test('caps history at 100 events', () => {
      const profile = createInitialCreditProfile(0);

      for (let i = 0; i < 110; i++) {
        const event: CreditEvent = {
          time: i * 168,
          type: 'payment_on_time',
          amount: 100,
          lenderId: 'counters_guild',
          loanId: `loan_${i}`,
        };
        recordCreditEvent(profile, event, i * 168);
      }

      expect(profile.history.length).toBe(100);
    });

    test('updates lastUpdated time', () => {
      const profile = createInitialCreditProfile(0);
      const event: CreditEvent = {
        time: 500,
        type: 'payment_on_time',
        amount: 100,
        lenderId: 'counters_guild',
        loanId: 'loan_1',
      };

      recordCreditEvent(profile, event, 500);

      expect(profile.lastUpdated).toBe(500);
    });

    test('updates tier when score crosses threshold', () => {
      const profile = createInitialCreditProfile(0);
      // Start at 650, need +50 to reach 700 (good tier)
      // Each on-time payment is +5, so need 10 payments

      // Add enough on-time payments to push over threshold to good tier
      for (let i = 0; i < 10; i++) {
        const event: CreditEvent = {
          time: i * 168,
          type: 'payment_on_time',
          amount: 500,
          lenderId: 'counters_guild',
          loanId: `loan_${i}`,
        };
        recordCreditEvent(profile, event, i * 168);
      }

      expect(profile.score).toBeGreaterThanOrEqual(700);
      expect(profile.tier).toBe('good');
    });
  });

  describe('recordInquiry', () => {
    test('adds inquiry to list', () => {
      const profile = createInitialCreditProfile(0);
      const inquiry: CreditInquiry = {
        time: 0,
        lenderId: 'counters_guild',
        approved: true,
      };

      recordInquiry(profile, inquiry);

      expect(profile.inquiries).toContain(inquiry);
    });

    test('caps inquiries at 20', () => {
      const profile = createInitialCreditProfile(0);

      for (let i = 0; i < 25; i++) {
        const inquiry: CreditInquiry = {
          time: i,
          lenderId: 'counters_guild',
          approved: true,
        };
        recordInquiry(profile, inquiry);
      }

      expect(profile.inquiries.length).toBe(20);
    });

    test('reduces score slightly', () => {
      const profile = createInitialCreditProfile(0);
      const initialScore = profile.score;

      const inquiry: CreditInquiry = {
        time: 0,
        lenderId: 'counters_guild',
        approved: true,
      };
      recordInquiry(profile, inquiry);

      expect(profile.score).toBeLessThan(initialScore);
    });
  });

  describe('getScoreBreakdown', () => {
    test('returns breakdown of score factors', () => {
      const profile = createInitialCreditProfile(0);
      const breakdown = getScoreBreakdown(profile);

      expect(breakdown).toHaveProperty('paymentHistory');
      expect(breakdown).toHaveProperty('creditUtilization');
      expect(breakdown).toHaveProperty('creditAge');
      expect(breakdown).toHaveProperty('creditMix');
      expect(breakdown).toHaveProperty('newCredit');
    });

    test('payment history reflects events', () => {
      const profile = createInitialCreditProfile(0);

      // Good payment history
      for (let i = 0; i < 5; i++) {
        profile.history.push({
          time: i * 168,
          type: 'payment_on_time',
          amount: 100,
          lenderId: 'counters_guild',
          loanId: `loan_${i}`,
        });
      }

      const breakdown = getScoreBreakdown(profile);
      expect(breakdown.paymentHistory).toBeGreaterThan(50);
    });

    test('new credit reflects recent inquiries', () => {
      const profile = createInitialCreditProfile(0);

      // Many recent inquiries = bad
      for (let i = 0; i < 5; i++) {
        profile.inquiries.push({
          time: i,
          lenderId: 'counters_guild',
          approved: false,
        });
      }

      const breakdown = getScoreBreakdown(profile);
      expect(breakdown.newCredit).toBeLessThan(50);
    });
  });

  describe('Credit tier constants', () => {
    test('tiers cover full 300-850 range', () => {
      expect(CREDIT_TIERS.very_poor.min).toBe(300);
      expect(CREDIT_TIERS.excellent.max).toBe(850);
    });

    test('tiers are contiguous', () => {
      expect(CREDIT_TIERS.very_poor.max + 1).toBe(CREDIT_TIERS.poor.min);
      expect(CREDIT_TIERS.poor.max + 1).toBe(CREDIT_TIERS.fair.min);
      expect(CREDIT_TIERS.fair.max + 1).toBe(CREDIT_TIERS.good.min);
      expect(CREDIT_TIERS.good.max + 1).toBe(CREDIT_TIERS.excellent.min);
    });
  });

  describe('Credit score impact constants', () => {
    test('positive events have positive impacts', () => {
      expect(CREDIT_SCORE_IMPACTS.payment_on_time).toBeGreaterThan(0);
      expect(CREDIT_SCORE_IMPACTS.payoff).toBeGreaterThan(0);
    });

    test('negative events have negative impacts', () => {
      expect(CREDIT_SCORE_IMPACTS.payment_late).toBeLessThan(0);
      expect(CREDIT_SCORE_IMPACTS.payment_missed).toBeLessThan(0);
      expect(CREDIT_SCORE_IMPACTS.default).toBeLessThan(0);
      expect(CREDIT_SCORE_IMPACTS.bankruptcy).toBeLessThan(0);
      expect(CREDIT_SCORE_IMPACTS.inquiry).toBeLessThan(0);
    });

    test('severity ordering is correct', () => {
      // late < missed < default < bankruptcy
      expect(CREDIT_SCORE_IMPACTS.payment_late).toBeGreaterThan(CREDIT_SCORE_IMPACTS.payment_missed);
      expect(CREDIT_SCORE_IMPACTS.payment_missed).toBeGreaterThan(CREDIT_SCORE_IMPACTS.default);
      expect(CREDIT_SCORE_IMPACTS.default).toBeGreaterThan(CREDIT_SCORE_IMPACTS.bankruptcy);
    });
  });
});
