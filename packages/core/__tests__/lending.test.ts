/**
 * Lending System Tests
 *
 * Tests for loan products, applications, and payment processing.
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';
import {
  calculateInterestRate,
  evaluateLoanApplication,
  createLoanAccount,
  calculateWeeklyPayment,
  processLoanPayment,
} from '../src/finance/lending.js';
import { createInitialCreditProfile } from '../src/finance/credit.js';
import type { CreditProfile, Lender, LoanProduct, LoanApplication, LoanAccount } from '../src/types.js';
import { DEFAULT_LENDERS, STARTING_CREDIT_SCORE } from '../src/data/loader.js';

describe('Lending System', () => {
  let countersGuild: Lender;
  let creditBuilder: LoanProduct;
  let personalLoan: LoanProduct;
  let shipMortgage: LoanProduct;

  beforeEach(() => {
    countersGuild = DEFAULT_LENDERS.find(l => l.id === 'counters_guild')!;
    creditBuilder = countersGuild.products.find(p => p.id === 'credit_builder')!;
    personalLoan = countersGuild.products.find(p => p.id === 'personal_loan')!;
    shipMortgage = countersGuild.products.find(p => p.id === 'ship_mortgage')!;
  });

  describe('Interest Rate Calculation', () => {
    test('base rate for excellent credit (750+)', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 780;
      profile.tier = 'excellent';

      const rate = calculateInterestRate(countersGuild, profile, personalLoan, 5000);
      expect(rate).toBeCloseTo(personalLoan.baseRate, 2);
    });

    test('base rate for good credit (700+)', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 720;
      profile.tier = 'good';

      const rate = calculateInterestRate(countersGuild, profile, personalLoan, 5000);
      expect(rate).toBeCloseTo(personalLoan.baseRate, 2);
    });

    test('+2% for fair credit (650-699)', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 670;
      profile.tier = 'fair';

      const rate = calculateInterestRate(countersGuild, profile, personalLoan, 5000);
      expect(rate).toBeCloseTo(personalLoan.baseRate + 0.02, 2);
    });

    test('+5% for poor credit (550-649)', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 580;
      profile.tier = 'poor';

      const rate = calculateInterestRate(countersGuild, profile, personalLoan, 5000);
      expect(rate).toBeCloseTo(personalLoan.baseRate + 0.05, 2);
    });

    test('+10% for very poor credit (<550)', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 450;
      profile.tier = 'very_poor';

      const rate = calculateInterestRate(countersGuild, profile, personalLoan, 5000);
      expect(rate).toBeCloseTo(personalLoan.baseRate + 0.10, 2);
    });

    test('respects lender floor rate', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 850;
      profile.tier = 'excellent';

      // Even with excellent credit, rate can't go below floor
      const rate = calculateInterestRate(countersGuild, profile, creditBuilder, 1000);
      expect(rate).toBeGreaterThanOrEqual(countersGuild.floorRate);
    });
  });

  describe('Loan Application Evaluation', () => {
    test('approves credit builder for new player', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 45,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      expect(decision.approved).toBe(true);
    });

    test('denies credit builder if existing debt', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 45,
      };

      // Simulate existing debt by passing totalDebt > 0
      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 1000, 10000);
      expect(decision.approved).toBe(false);
      expect(decision.reason).toContain('existing debt');
    });

    test('denies credit builder if credit score too high', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 700;
      profile.tier = 'good';

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 45,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      expect(decision.approved).toBe(false);
      expect(decision.reason?.toLowerCase()).toContain('credit score');
    });

    test('denies personal loan with poor credit', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 550;
      profile.tier = 'poor';

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'personal_loan',
        amount: 5000,
        termDays: 60,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, personalLoan, application, 0, 10000);
      expect(decision.approved).toBe(false);
      expect(decision.reason).toContain('credit score');
    });

    test('approves personal loan with good credit', () => {
      const profile = createInitialCreditProfile(0);
      profile.score = 720;
      profile.tier = 'good';
      profile.oldestAccountDate = 0; // Account age > 14 days

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'personal_loan',
        amount: 5000,
        termDays: 60,
      };

      // Account age needs to be at least 14 days (336 hours)
      const decision = evaluateLoanApplication(profile, countersGuild, personalLoan, application, 0, 10000, 500);
      expect(decision.approved).toBe(true);
    });

    test('denies loan if amount exceeds max', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 5000, // Max is 2000
        termDays: 45,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      expect(decision.approved).toBe(false);
      expect(decision.reason).toContain('amount');
    });

    test('denies loan if term exceeds max', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 90, // Max is 60
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      expect(decision.approved).toBe(false);
      expect(decision.reason).toContain('term');
    });
  });

  describe('Weekly Payment Calculation', () => {
    test('calculates correct weekly payment', () => {
      // 1000 principal, 8% annual rate, 28 days (4 weeks)
      const payment = calculateWeeklyPayment(1000, 0.08, 28);
      // Weekly rate = 0.08 / 52 = 0.00154
      // For 4 weeks, total with interest ≈ 1006
      // Weekly payment ≈ 251.5
      expect(payment).toBeGreaterThan(250);
      expect(payment).toBeLessThan(260);
    });

    test('longer terms have smaller weekly payments', () => {
      const shortTerm = calculateWeeklyPayment(1000, 0.08, 28);
      const longTerm = calculateWeeklyPayment(1000, 0.08, 56);

      expect(longTerm).toBeLessThan(shortTerm);
    });

    test('higher rates mean higher weekly payments', () => {
      const lowRate = calculateWeeklyPayment(1000, 0.08, 28);
      const highRate = calculateWeeklyPayment(1000, 0.16, 28);

      expect(highRate).toBeGreaterThan(lowRate);
    });
  });

  describe('Loan Account Creation', () => {
    test('creates account with correct fields', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 45,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      expect(decision.approved).toBe(true);

      const account = createLoanAccount(decision, application, 100); // Start time = 100

      expect(account.lenderId).toBe('counters_guild');
      expect(account.productId).toBe('credit_builder');
      expect(account.principal).toBe(1500);
      expect(account.balance).toBe(1500);
      expect(account.status).toBe('active');
      expect(account.startDate).toBe(100);
      expect(account.payments).toHaveLength(0);
      expect(account.daysLate).toBe(0);
    });

    test('calculates first payment due date', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 45,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);

      // First payment due in 7 days (168 hours)
      expect(account.nextPaymentDue).toBe(168);
    });
  });

  describe('Loan Payment Processing', () => {
    test('full payment reduces balance', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42, // 6 weeks
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);
      const weeklyPayment = account.weeklyPayment;

      const result = processLoanPayment(account, weeklyPayment, 168);

      expect(result.success).toBe(true);
      expect(account.balance).toBeLessThan(1500);
      expect(account.payments).toHaveLength(1);
    });

    test('partial payment is allowed', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);
      const halfPayment = account.weeklyPayment / 2;

      const result = processLoanPayment(account, halfPayment, 168);

      expect(result.success).toBe(true);
      expect(result.shortfall).toBeGreaterThan(0);
    });

    test('extra payment reduces balance faster', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);
      const doublePayment = account.weeklyPayment * 2;
      const initialBalance = account.balance;

      processLoanPayment(account, doublePayment, 168);

      expect(account.balance).toBeLessThan(initialBalance - account.weeklyPayment);
    });

    test('paying off loan sets status to paid_off', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);

      // Pay off entire balance
      const result = processLoanPayment(account, account.balance + 100, 168);

      expect(result.success).toBe(true);
      expect(account.status).toBe('paid_off');
      expect(account.balance).toBe(0);
    });

    test('advances next payment due date', () => {
      const profile = createInitialCreditProfile(0);

      const application: LoanApplication = {
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42,
      };

      const decision = evaluateLoanApplication(profile, countersGuild, creditBuilder, application, 0, 10000);
      const account = createLoanAccount(decision, application, 0);
      const originalDue = account.nextPaymentDue;

      processLoanPayment(account, account.weeklyPayment, 168);

      expect(account.nextPaymentDue).toBe(originalDue + 168); // Next week
    });
  });

  describe('Default Lenders', () => {
    test('Counters Guild exists', () => {
      expect(countersGuild).toBeDefined();
      expect(countersGuild.name).toBe('Counters Guild');
      expect(countersGuild.type).toBe('bank');
    });

    test('has credit builder product', () => {
      expect(creditBuilder).toBeDefined();
      expect(creditBuilder.type).toBe('credit_builder');
      expect(creditBuilder.minAmount).toBe(1000);
      expect(creditBuilder.maxAmount).toBe(2000);
    });

    test('has personal loan product', () => {
      expect(personalLoan).toBeDefined();
      expect(personalLoan.type).toBe('personal');
      expect(personalLoan.requirements.minCreditScore).toBeGreaterThan(STARTING_CREDIT_SCORE);
    });

    test('has ship mortgage product', () => {
      expect(shipMortgage).toBeDefined();
      expect(shipMortgage.type).toBe('ship_mortgage');
      expect(shipMortgage.collateralRequired).toBe(true);
    });
  });
});
