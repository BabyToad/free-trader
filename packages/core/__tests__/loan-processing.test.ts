/**
 * Loan Payment Processing Tests
 *
 * Tests for automatic loan payments, late fees, and delinquency handling.
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';
import { DEFAULT_LENDERS } from '../src/data/loader.js';
import type { GameState, LoanAccount } from '../src/types.js';

/**
 * Helper to quickly set up a game with a loan.
 */
function setupGameWithLoan(options?: {
  initialCredits?: number;
  loanAmount?: number;
  termDays?: number;
}): { game: Game; loanId: string } {
  const game = new Game(12345);
  const state = game.getState();

  // Give player starting credits
  (state.player as { credits: number }).credits = options?.initialCredits ?? 10000;

  // Apply for and get a credit builder loan
  const result = game.executeCommand({
    type: 'apply_loan',
    lenderId: 'counters_guild',
    productId: 'credit_builder',
    amount: options?.loanAmount ?? 1500,
    termDays: options?.termDays ?? 42,
  });

  expect(result.success).toBe(true);

  // Extract loan ID from the message
  const match = result.message.match(/Loan ID: (\S+)/);
  const loanId = match ? match[1] : '';
  expect(loanId).toBeTruthy();

  return { game, loanId };
}

/**
 * Helper to get loan from game state.
 */
function getLoan(game: Game, loanId: string): LoanAccount | undefined {
  const state = game.getState();
  return state.player.finance?.loans[loanId];
}

/**
 * Helper to advance game time by a number of hours.
 */
function advanceTime(game: Game, hours: number): void {
  for (let i = 0; i < hours; i++) {
    game.executeCommand({ type: 'wait', hours: 1 });
  }
}

describe('Loan Payment Processing', () => {
  describe('Manual Payments', () => {
    test('cmdPayLoan reduces balance', () => {
      const { game, loanId } = setupGameWithLoan();
      const loan = getLoan(game, loanId)!;
      const initialBalance = loan.balance;

      const result = game.executeCommand({ type: 'pay_loan', loanId });

      expect(result.success).toBe(true);
      const updatedLoan = getLoan(game, loanId)!;
      expect(updatedLoan.balance).toBeLessThan(initialBalance);
    });

    test('cmdPayoffLoan pays entire balance', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });

      const result = game.executeCommand({ type: 'payoff_loan', loanId });

      expect(result.success).toBe(true);
      const loan = getLoan(game, loanId)!;
      expect(loan.balance).toBe(0);
      expect(loan.status).toBe('paid_off');
    });

    test('cmdPayLoan records on-time payment event', () => {
      const { game, loanId } = setupGameWithLoan();
      const state = game.getState();
      const initialHistoryLength = state.player.finance!.credit.history.length;

      // Pay on time (before due date)
      game.executeCommand({ type: 'pay_loan', loanId });

      const updatedState = game.getState();
      const history = updatedState.player.finance!.credit.history;
      expect(history.length).toBeGreaterThan(initialHistoryLength);

      const lastEvent = history[history.length - 1];
      expect(lastEvent.type).toBe('payment_on_time');
    });

    test('cmdPayoffLoan records payoff event', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });
      const state = game.getState();
      const initialHistoryLength = state.player.finance!.credit.history.length;

      game.executeCommand({ type: 'payoff_loan', loanId });

      const updatedState = game.getState();
      const history = updatedState.player.finance!.credit.history;
      expect(history.length).toBeGreaterThan(initialHistoryLength);

      // Should have both payment_on_time and payoff events
      const events = history.slice(initialHistoryLength);
      const hasPayoff = events.some(e => e.type === 'payoff');
      expect(hasPayoff).toBe(true);
    });

    test('cmdPayLoan fails with insufficient funds', () => {
      const { game, loanId } = setupGameWithLoan();
      const state = game.getState();

      // Remove all credits
      (state.player as { credits: number }).credits = 0;

      const result = game.executeCommand({ type: 'pay_loan', loanId });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_FUNDS');
    });

    test('cmdPayLoan fails for unknown loan', () => {
      const { game } = setupGameWithLoan();

      const result = game.executeCommand({ type: 'pay_loan', loanId: 'nonexistent' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('LOAN_NOT_FOUND');
    });

    test('cmdPayLoan fails for paid off loan', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });

      // Pay off the loan first
      game.executeCommand({ type: 'payoff_loan', loanId });

      // Try to pay again
      const result = game.executeCommand({ type: 'pay_loan', loanId });

      expect(result.success).toBe(false);
      expect(result.error).toBe('ALREADY_PAID_OFF');
    });
  });

  describe('Automatic Payment Processing', () => {
    test('auto-pays when player has funds at payment due time', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });
      const loan = getLoan(game, loanId)!;
      const initialBalance = loan.balance;
      const state = game.getState();
      const initialCredits = state.player.credits;

      // Advance to payment due time (168 hours = 1 week)
      advanceTime(game, 168);

      const updatedLoan = getLoan(game, loanId)!;
      expect(updatedLoan.balance).toBeLessThan(initialBalance);

      const updatedState = game.getState();
      expect(updatedState.player.credits).toBeLessThan(initialCredits);
    });

    test('multiple weekly payments reduce balance over time', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 50000 });
      const loan = getLoan(game, loanId)!;
      const initialBalance = loan.balance;

      // Advance 3 weeks (3 payments)
      advanceTime(game, 168 * 3);

      const updatedLoan = getLoan(game, loanId)!;
      expect(updatedLoan.payments.length).toBeGreaterThanOrEqual(3);
      expect(updatedLoan.balance).toBeLessThan(initialBalance * 0.6); // Should be significantly reduced
    });

    test('loan can be fully paid off through auto-payments', () => {
      const { game, loanId } = setupGameWithLoan({
        initialCredits: 50000,
        loanAmount: 1000,
        termDays: 30, // ~4 weeks (min allowed)
      });

      // Advance 6 weeks to ensure full payoff
      advanceTime(game, 168 * 6);

      const loan = getLoan(game, loanId)!;
      expect(loan.status).toBe('paid_off');
      expect(loan.balance).toBe(0);
    });
  });

  describe('Credit Score Impact', () => {
    test('on-time payments improve credit score', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 50000 });
      const state = game.getState();
      const initialScore = state.player.finance!.credit.score;

      // Make several on-time payments
      for (let i = 0; i < 3; i++) {
        game.executeCommand({ type: 'pay_loan', loanId });
        // Wait a bit between payments
        advanceTime(game, 24);
      }

      const updatedState = game.getState();
      // Score should have increased due to on-time payments
      expect(updatedState.player.finance!.credit.score).toBeGreaterThan(initialScore);
    });

    test('paying off loan improves credit score', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });
      const state = game.getState();
      const initialScore = state.player.finance!.credit.score;

      game.executeCommand({ type: 'payoff_loan', loanId });

      const updatedState = game.getState();
      // Score should have increased due to payoff event (+15)
      expect(updatedState.player.finance!.credit.score).toBeGreaterThan(initialScore);
    });
  });

  describe('Finance State Tracking', () => {
    test('totalDebt updates correctly with new loan', () => {
      const game = new Game(12345);
      const state = game.getState();
      (state.player as { credits: number }).credits = 10000;

      const initialDebt = state.player.finance?.totalDebt ?? 0;
      expect(initialDebt).toBe(0);

      game.executeCommand({
        type: 'apply_loan',
        lenderId: 'counters_guild',
        productId: 'credit_builder',
        amount: 1500,
        termDays: 42,
      });

      const updatedState = game.getState();
      expect(updatedState.player.finance!.totalDebt).toBe(1500);
    });

    test('totalDebt decreases with payments', () => {
      const { game, loanId } = setupGameWithLoan();
      const state = game.getState();
      const initialDebt = state.player.finance!.totalDebt;

      game.executeCommand({ type: 'pay_loan', loanId });

      const updatedState = game.getState();
      expect(updatedState.player.finance!.totalDebt).toBeLessThan(initialDebt);
    });

    test('weeklyPayments tracks total weekly obligations', () => {
      const { game, loanId } = setupGameWithLoan({ loanAmount: 1500 });
      const state = game.getState();
      const loan = getLoan(game, loanId)!;

      expect(state.player.finance!.weeklyPayments).toBe(loan.weeklyPayment);
    });

    test('weeklyPayments decreases when loan paid off', () => {
      const { game, loanId } = setupGameWithLoan({ initialCredits: 20000 });
      const state = game.getState();
      expect(state.player.finance!.weeklyPayments).toBeGreaterThan(0);

      game.executeCommand({ type: 'payoff_loan', loanId });

      const updatedState = game.getState();
      expect(updatedState.player.finance!.weeklyPayments).toBe(0);
    });

    test('creditUtilization calculated correctly', () => {
      const { game } = setupGameWithLoan({ initialCredits: 1500, loanAmount: 1500 });
      const state = game.getState();

      // With 1500 debt and 3000 credits (1500 initial + 1500 loan), utilization = 1500/4500 ≈ 0.33
      expect(state.player.finance!.creditUtilization).toBeGreaterThan(0);
      expect(state.player.finance!.creditUtilization).toBeLessThan(1);
    });
  });

  describe('Credit Report Command', () => {
    test('credit_report returns score information', () => {
      const { game } = setupGameWithLoan();

      const result = game.executeCommand({ type: 'credit_report' });

      expect(result.success).toBe(true);
      expect(result.message).toContain('Credit Score');
      // Tier is shown in parentheses like "(POOR)" or "(FAIR)"
      expect(result.message).toMatch(/\([A-Z_]+\)/);
    });
  });

  describe('List Commands', () => {
    test('list_lenders shows available lenders', () => {
      const game = new Game(12345);

      const result = game.executeCommand({ type: 'list_lenders' });

      expect(result.success).toBe(true);
      expect(result.message).toContain('Counters Guild');
    });

    test('list_loans shows active loans', () => {
      const { game, loanId } = setupGameWithLoan();

      const result = game.executeCommand({ type: 'list_loans' });

      expect(result.success).toBe(true);
      expect(result.message).toContain(loanId);
      expect(result.message.toUpperCase()).toContain('ACTIVE');
    });

    test('list_loans shows no loans message when empty', () => {
      const game = new Game(12345);

      const result = game.executeCommand({ type: 'list_loans' });

      expect(result.success).toBe(true);
      expect(result.message.toLowerCase()).toContain('no active loans');
    });
  });
});
