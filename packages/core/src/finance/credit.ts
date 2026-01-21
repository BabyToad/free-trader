/**
 * Credit Score System
 *
 * Implements a FICO-like credit scoring system for the banking and finance mechanics.
 * Credit scores range from 300 (very poor) to 850 (excellent).
 */

import type {
  GameTime,
  CreditTier,
  CreditProfile,
  CreditEvent,
  CreditInquiry,
  ScoreFactors,
} from '../types.js';
import {
  STARTING_CREDIT_SCORE,
  CREDIT_TIERS,
  CREDIT_SCORE_IMPACTS,
} from '../data/loader.js';

/** Maximum number of credit events to keep in history */
const MAX_HISTORY_EVENTS = 100;

/** Maximum number of inquiries to track */
const MAX_INQUIRIES = 20;

/**
 * Creates an initial credit profile for a new player.
 */
export function createInitialCreditProfile(time: GameTime): CreditProfile {
  return {
    score: STARTING_CREDIT_SCORE,
    tier: getCreditTier(STARTING_CREDIT_SCORE),
    history: [],
    inquiries: [],
    bankruptcies: [],
    oldestAccountDate: null,
    lastUpdated: time,
  };
}

/**
 * Gets the credit tier for a given score.
 */
export function getCreditTier(score: number): CreditTier {
  if (score >= CREDIT_TIERS.excellent.min) return 'excellent';
  if (score >= CREDIT_TIERS.good.min) return 'good';
  if (score >= CREDIT_TIERS.fair.min) return 'fair';
  if (score >= CREDIT_TIERS.poor.min) return 'poor';
  return 'very_poor';
}

/**
 * Calculates the credit score based on profile and current utilization.
 *
 * The score starts at the baseline (650 for new players) and is adjusted by:
 * - Credit event impacts (payment history)
 * - Credit utilization penalty (high utilization hurts)
 * - Inquiry penalty (recent inquiries hurt)
 *
 * @param profile - The credit profile
 * @param utilization - Current credit utilization ratio (0-1)
 * @returns The calculated credit score (300-850)
 */
export function calculateCreditScore(profile: CreditProfile, utilization: number): number {
  // Start at baseline
  let score = STARTING_CREDIT_SCORE;

  // Apply impacts from credit events
  for (const event of profile.history) {
    score += CREDIT_SCORE_IMPACTS[event.type];
  }

  // Apply inquiry penalty (each inquiry hurts a bit)
  score += profile.inquiries.length * CREDIT_SCORE_IMPACTS.inquiry;

  // Apply utilization penalty if they have active credit
  // High utilization (>30%) hurts score
  if (profile.history.length > 0 && utilization > 0.3) {
    // Penalty increases with utilization above 30%
    // At 100% utilization, penalty is -50 points
    const utilizationPenalty = Math.round((utilization - 0.3) * 70);
    score -= utilizationPenalty;
  }

  // Clamp to valid range (300-850)
  return Math.max(300, Math.min(850, score));
}

/**
 * Records a credit event and updates the profile.
 *
 * @param profile - The credit profile to update
 * @param event - The credit event to record
 * @param time - Current game time
 */
export function recordCreditEvent(profile: CreditProfile, event: CreditEvent, time: GameTime): void {
  // Add event to history
  profile.history.push(event);

  // Cap history at max events (keep most recent)
  if (profile.history.length > MAX_HISTORY_EVENTS) {
    profile.history = profile.history.slice(-MAX_HISTORY_EVENTS);
  }

  // Set oldest account date if this is first event
  if (profile.oldestAccountDate === null) {
    profile.oldestAccountDate = event.time;
  }

  // Recalculate score
  profile.score = calculateCreditScore(profile, 0);
  profile.tier = getCreditTier(profile.score);
  profile.lastUpdated = time;
}

/**
 * Records a credit inquiry.
 *
 * @param profile - The credit profile to update
 * @param inquiry - The inquiry to record
 */
export function recordInquiry(profile: CreditProfile, inquiry: CreditInquiry): void {
  // Add inquiry to list
  profile.inquiries.push(inquiry);

  // Cap inquiries at max (keep most recent)
  if (profile.inquiries.length > MAX_INQUIRIES) {
    profile.inquiries = profile.inquiries.slice(-MAX_INQUIRIES);
  }

  // Recalculate score (inquiries hurt score slightly)
  profile.score = calculateCreditScore(profile, 0);
  profile.tier = getCreditTier(profile.score);
}

/**
 * Gets a breakdown of the credit score factors.
 * Returns scores on a 0-100 scale for display purposes.
 *
 * @param profile - The credit profile
 * @param utilization - Optional current utilization ratio (default 0)
 * @returns Score factors on a 0-100 scale
 */
export function getScoreBreakdown(profile: CreditProfile, utilization: number = 0): ScoreFactors {
  const hasHistory = profile.history.length > 0;

  return {
    paymentHistory: calculatePaymentHistoryScore(profile),
    creditUtilization: calculateUtilizationScore(utilization, hasHistory),
    creditAge: calculateCreditAgeScore(profile),
    creditMix: calculateCreditMixScore(profile),
    newCredit: calculateNewCreditScore(profile),
  };
}

/**
 * Calculates payment history score (0-100).
 * Based on ratio of positive to negative events.
 */
function calculatePaymentHistoryScore(profile: CreditProfile): number {
  if (profile.history.length === 0) {
    // No history = neutral score
    return 63.6; // Maps to ~650 as base
  }

  let score = 63.6; // Start at neutral

  for (const event of profile.history) {
    const impact = CREDIT_SCORE_IMPACTS[event.type];
    // Scale impact to 0-100 scale (impacts are designed for 300-850 scale)
    score += (impact / 550) * 100;
  }

  // Clamp to 0-100
  return Math.max(0, Math.min(100, score));
}

/**
 * Calculates utilization score (0-100).
 * Lower utilization = higher score, but having no credit doesn't give full marks.
 */
function calculateUtilizationScore(utilization: number, hasHistory: boolean): number {
  const BASELINE = 63.636;

  // If no credit history, utilization shouldn't affect score much
  if (!hasHistory) {
    return BASELINE;
  }

  // Optimal utilization is under 30%
  // 0-10% = 100
  // 10-30% = 90-70
  // 30-50% = 70-50
  // 50-75% = 50-25
  // 75-100% = 25-0

  if (utilization <= 0.1) return 100;
  if (utilization <= 0.3) return 100 - (utilization - 0.1) * 150; // 100 to 70
  if (utilization <= 0.5) return 70 - (utilization - 0.3) * 100;  // 70 to 50
  if (utilization <= 0.75) return 50 - (utilization - 0.5) * 100; // 50 to 25
  return Math.max(0, 25 - (utilization - 0.75) * 100);            // 25 to 0
}

/**
 * Calculates credit age score (0-100).
 * Longer credit history = higher score.
 */
function calculateCreditAgeScore(profile: CreditProfile): number {
  if (profile.oldestAccountDate === null) {
    // No accounts = low score
    return 30;
  }

  // For now, return a moderate score since we don't track current time here
  // In practice, this would be: (currentTime - oldestAccountDate) / someScale
  // The longer the history, the better

  // Count events as proxy for age (more events = longer history)
  const eventCount = profile.history.length;
  if (eventCount === 0) return 30;
  if (eventCount < 5) return 40;
  if (eventCount < 10) return 50;
  if (eventCount < 20) return 60;
  if (eventCount < 50) return 75;
  return 90;
}

/**
 * Calculates credit mix score (0-100).
 * Variety of credit types = higher score.
 */
function calculateCreditMixScore(profile: CreditProfile): number {
  // For now, give a moderate base score
  // This would be enhanced when we have different loan types
  const uniqueLenders = new Set(profile.history.map(e => e.lenderId));
  const uniqueLoans = new Set(profile.history.filter(e => e.loanId).map(e => e.loanId));

  if (uniqueLenders.size === 0) return 50;
  if (uniqueLenders.size === 1 && uniqueLoans.size <= 1) return 55;
  if (uniqueLenders.size === 1) return 60;
  if (uniqueLenders.size === 2) return 70;
  return Math.min(90, 70 + uniqueLenders.size * 5);
}

/**
 * Calculates new credit score (0-100).
 * Many recent inquiries = lower score.
 */
function calculateNewCreditScore(profile: CreditProfile): number {
  const inquiryCount = profile.inquiries.length;

  // No inquiries = good (not shopping for credit desperately)
  if (inquiryCount === 0) return 80;

  // Few inquiries = fine
  if (inquiryCount <= 2) return 70;
  if (inquiryCount <= 4) return 55;
  if (inquiryCount <= 6) return 40;
  if (inquiryCount <= 10) return 25;

  // Many inquiries = concerning
  return Math.max(0, 25 - (inquiryCount - 10) * 3);
}
