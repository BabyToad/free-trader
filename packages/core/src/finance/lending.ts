/**
 * Lending System
 *
 * Handles loan products, applications, interest rates, and payment processing.
 */

import type {
  GameTime,
  CreditProfile,
  Lender,
  LoanProduct,
  LoanApplication,
  LoanDecision,
  LoanAccount,
  PaymentRecord,
  PaymentResult,
} from '../types.js';
import { CREDIT_TIER_RATE_ADJUSTMENTS } from '../data/loader.js';

/** Hours in a day */
const HOURS_PER_DAY = 24;

/** Hours in a week */
const HOURS_PER_WEEK = 168;

/** Weeks in a year (for interest calculations) */
const WEEKS_PER_YEAR = 52;

/** Counter for generating unique loan IDs */
let loanIdCounter = 0;

/**
 * Calculates the interest rate for a loan based on credit profile and product.
 *
 * @param lender - The lender offering the loan
 * @param profile - Borrower's credit profile
 * @param product - The loan product
 * @param amount - Loan amount requested
 * @param collateralValue - Optional collateral value (for secured loans)
 * @returns Annual interest rate (e.g., 0.08 for 8%)
 */
export function calculateInterestRate(
  lender: Lender,
  profile: CreditProfile,
  product: LoanProduct,
  amount: number,
  collateralValue?: number
): number {
  // Start with base rate
  let rate = product.baseRate;

  // Adjust for credit tier
  rate += CREDIT_TIER_RATE_ADJUSTMENTS[profile.tier];

  // Collateral can reduce rate
  if (collateralValue && collateralValue > 0) {
    const loanToValue = amount / collateralValue;
    if (loanToValue < 0.5) {
      rate -= 0.01; // -1% for low LTV
    } else if (loanToValue < 0.7) {
      rate -= 0.005; // -0.5% for moderate LTV
    }
  }

  // Respect floor rate
  return Math.max(rate, lender.floorRate);
}

/**
 * Evaluates a loan application and returns a decision.
 *
 * @param profile - Borrower's credit profile
 * @param lender - The lender
 * @param product - The loan product
 * @param application - The loan application
 * @param totalDebt - Borrower's current total debt
 * @param credits - Borrower's current credits (for income proxy)
 * @param currentTime - Current game time (for account age check)
 * @returns Loan decision with approval status and terms
 */
export function evaluateLoanApplication(
  profile: CreditProfile,
  lender: Lender,
  product: LoanProduct,
  application: LoanApplication,
  totalDebt: number,
  _credits: number,
  currentTime: GameTime = 0
): LoanDecision {
  const requirements = product.requirements;

  // Check credit score minimum
  if (profile.score < requirements.minCreditScore) {
    return {
      approved: false,
      reason: `Insufficient credit score. Minimum required: ${requirements.minCreditScore}, yours: ${profile.score}`,
    };
  }

  // Check credit score maximum (for credit builder products)
  if (requirements.maxCreditScore !== undefined && profile.score > requirements.maxCreditScore) {
    return {
      approved: false,
      reason: `Credit score too high for this product. Maximum: ${requirements.maxCreditScore}. Consider a different loan product.`,
    };
  }

  // Check existing debt (for credit builder)
  if (requirements.maxExistingDebt !== undefined && totalDebt > requirements.maxExistingDebt) {
    return {
      approved: false,
      reason: `Cannot have existing debt for this product. Current debt: ${totalDebt}`,
    };
  }

  // Check account age
  if (requirements.minAccountAge > 0) {
    const accountAgeDays = profile.oldestAccountDate !== null
      ? Math.floor((currentTime - profile.oldestAccountDate) / HOURS_PER_DAY)
      : 0;

    if (accountAgeDays < requirements.minAccountAge) {
      return {
        approved: false,
        reason: `Credit history too short. Minimum ${requirements.minAccountAge} days required, you have ${accountAgeDays} days.`,
      };
    }
  }

  // Check amount bounds
  if (application.amount < product.minAmount) {
    return {
      approved: false,
      reason: `Loan amount below minimum. Minimum: ${product.minAmount}, requested: ${application.amount}`,
    };
  }

  if (application.amount > product.maxAmount) {
    return {
      approved: false,
      reason: `Loan amount exceeds maximum. Maximum: ${product.maxAmount}, requested: ${application.amount}`,
    };
  }

  // Check term bounds
  if (application.termDays < product.termDays.min) {
    return {
      approved: false,
      reason: `Loan term below minimum. Minimum: ${product.termDays.min} days, requested: ${application.termDays} days`,
    };
  }

  if (application.termDays > product.termDays.max) {
    return {
      approved: false,
      reason: `Loan term exceeds maximum. Maximum: ${product.termDays.max} days, requested: ${application.termDays} days`,
    };
  }

  // Check collateral requirement
  if (product.collateralRequired && !application.collateralId) {
    return {
      approved: false,
      reason: 'This loan requires collateral. Please provide a ship as collateral.',
    };
  }

  // Calculate rate and terms
  const rate = calculateInterestRate(lender, profile, product, application.amount);
  const weeklyPayment = calculateWeeklyPayment(application.amount, rate, application.termDays);
  const totalWeeks = Math.ceil(application.termDays / 7);
  const totalInterest = (weeklyPayment * totalWeeks) - application.amount;

  return {
    approved: true,
    rate,
    weeklyPayment,
    totalInterest,
  };
}

/**
 * Calculates the weekly payment for a loan using amortization.
 *
 * @param principal - Loan principal amount
 * @param annualRate - Annual interest rate (e.g., 0.08 for 8%)
 * @param termDays - Loan term in days
 * @returns Weekly payment amount
 */
export function calculateWeeklyPayment(principal: number, annualRate: number, termDays: number): number {
  const weeklyRate = annualRate / WEEKS_PER_YEAR;
  const totalWeeks = Math.ceil(termDays / 7);

  // Handle zero interest rate
  if (annualRate === 0) {
    return principal / totalWeeks;
  }

  // Standard amortization formula
  // P = (r * PV) / (1 - (1 + r)^-n)
  const payment = (weeklyRate * principal) / (1 - Math.pow(1 + weeklyRate, -totalWeeks));

  return Math.round(payment * 100) / 100; // Round to 2 decimal places
}

/**
 * Creates a new loan account from an approved application.
 *
 * @param decision - The approved loan decision
 * @param application - The loan application
 * @param startTime - Time the loan starts
 * @returns A new loan account
 */
export function createLoanAccount(
  decision: LoanDecision,
  application: LoanApplication,
  startTime: GameTime
): LoanAccount {
  if (!decision.approved || decision.rate === undefined || decision.weeklyPayment === undefined) {
    throw new Error('Cannot create loan account from denied application');
  }

  const id = `loan_${++loanIdCounter}_${startTime}`;

  return {
    id,
    lenderId: application.lenderId,
    productId: application.productId,
    principal: application.amount,
    rate: decision.rate,
    termDays: application.termDays,
    weeklyPayment: decision.weeklyPayment,
    balance: application.amount,
    status: 'active',
    startDate: startTime,
    nextPaymentDue: startTime + HOURS_PER_WEEK, // First payment due in 1 week
    payments: [],
    daysLate: 0,
  };
}

/**
 * Processes a loan payment.
 *
 * @param account - The loan account
 * @param amount - Payment amount
 * @param time - Current game time
 * @returns Payment result with details
 */
export function processLoanPayment(account: LoanAccount, amount: number, time: GameTime): PaymentResult {
  if (account.status === 'paid_off') {
    return {
      success: false,
      amountPaid: 0,
      principalPaid: 0,
      interestPaid: 0,
      remainingBalance: 0,
    };
  }

  // Calculate interest portion (accrued since last payment or start)
  const weeklyRate = account.rate / WEEKS_PER_YEAR;
  const interestPortion = account.balance * weeklyRate;

  // Cap payment at balance + interest
  const maxPayment = account.balance + interestPortion;
  const actualPayment = Math.min(amount, maxPayment);

  // Apply payment: interest first, then principal
  const interestPaid = Math.min(actualPayment, interestPortion);
  const principalPaid = actualPayment - interestPaid;

  // Update balance
  account.balance = Math.max(0, account.balance - principalPaid);

  // Record payment
  const isLate = time > account.nextPaymentDue;
  const payment: PaymentRecord = {
    time,
    amount: actualPayment,
    principal: principalPaid,
    interest: interestPaid,
    late: isLate,
  };
  account.payments.push(payment);

  // Calculate shortfall if partial payment
  const shortfall = actualPayment < account.weeklyPayment
    ? account.weeklyPayment - actualPayment
    : undefined;

  // Update next payment due (advance by one week)
  if (account.balance > 0) {
    account.nextPaymentDue += HOURS_PER_WEEK;
  }

  // Check if paid off
  if (account.balance <= 0) {
    account.status = 'paid_off';
    account.balance = 0;
  }

  return {
    success: true,
    amountPaid: actualPayment,
    principalPaid,
    interestPaid,
    shortfall,
    remainingBalance: account.balance,
  };
}

/**
 * Gets the total amount needed to pay off a loan.
 *
 * @param account - The loan account
 * @returns Total payoff amount including any accrued interest
 */
export function getPayoffAmount(account: LoanAccount): number {
  const weeklyRate = account.rate / WEEKS_PER_YEAR;
  const accruedInterest = account.balance * weeklyRate;
  return account.balance + accruedInterest;
}

/**
 * Resets the loan ID counter (for testing).
 */
export function resetLoanIdCounter(): void {
  loanIdCounter = 0;
}
