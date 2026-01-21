/**
 * useBanking Hook
 *
 * Fetches banking and finance data with SWR.
 * Provides credit score, loans, and lenders in display format.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError } from '../types'

// ============================================================================
// TYPES
// ============================================================================

export type CreditTier = 'excellent' | 'good' | 'fair' | 'poor' | 'very_poor'
export type LoanStatus = 'active' | 'paid_off' | 'late' | 'delinquent' | 'default'
export type LoanType = 'credit_builder' | 'personal' | 'ship_mortgage' | 'cargo_line'

interface CreditProfile {
  score: number
  tier: CreditTier
  history: unknown[]
  inquiries: unknown[]
  bankruptcies: unknown[]
  oldestAccountDate: number | null
  lastUpdated: number
}

interface ScoreFactors {
  paymentHistory: number
  creditUtilization: number
  creditAge: number
  creditMix: number
  newCredit: number
}

interface LoanProduct {
  id: string
  name: string
  type: LoanType
  minAmount: number
  maxAmount: number
  baseRate: number
  termDays: { min: number; max: number }
  requirements: {
    minCreditScore: number
    maxCreditScore?: number
    minAccountAge: number
    maxDebtToIncome?: number
    maxExistingDebt?: number
  }
  collateralRequired: boolean
  earlyPaymentPenalty: number
}

interface Lender {
  id: string
  name: string
  type: string
  factionId?: string
  products: LoanProduct[]
  collectionMethod: 'legal' | 'aggressive' | 'violent'
  floorRate: number
  maxLoanToValue: number
}

interface LoanAccount {
  id: string
  lenderId: string
  productId: string
  principal: number
  rate: number
  termDays: number
  weeklyPayment: number
  balance: number
  status: LoanStatus
  startDate: number
  nextPaymentDue: number
  daysLate: number
}

interface FinanceState {
  credit: CreditProfile
  loans: Record<string, LoanAccount>
  totalDebt: number
  weeklyPayments: number
  creditUtilization: number
}

// ============================================================================
// DISPLAY TYPES
// ============================================================================

export interface DisplayCreditProfile {
  score: number
  tier: CreditTier
  tierLabel: string
  tierColor: string
  scorePercent: number // Position in 300-850 range
  historyCount: number
  inquiryCount: number
  accountAgeLabel: string
}

export interface DisplayScoreFactors {
  paymentHistory: { value: number; label: string; color: string; weight: string }
  creditUtilization: { value: number; label: string; color: string; weight: string }
  creditAge: { value: number; label: string; color: string; weight: string }
  creditMix: { value: number; label: string; color: string; weight: string }
  newCredit: { value: number; label: string; color: string; weight: string }
}

export interface DisplayLoan {
  id: string
  lenderName: string
  productName: string
  principal: number
  principalFormatted: string
  balance: number
  balanceFormatted: string
  rate: number
  rateFormatted: string
  weeklyPayment: number
  weeklyPaymentFormatted: string
  status: LoanStatus
  statusLabel: string
  statusColor: string
  nextPaymentDue: number
  nextPaymentFormatted: string
  daysLate: number
  progress: number // % paid off
}

export interface DisplayLoanProduct {
  id: string
  name: string
  type: LoanType
  typeLabel: string
  minAmount: number
  maxAmount: number
  minAmountFormatted: string
  maxAmountFormatted: string
  baseRate: number
  baseRateFormatted: string
  termMin: number
  termMax: number
  termLabel: string
  requirements: LoanProduct['requirements']
  collateralRequired: boolean
  meetsRequirements: boolean
  requirementReason?: string
}

export interface DisplayLender {
  id: string
  name: string
  type: string
  typeLabel: string
  products: DisplayLoanProduct[]
  hasAvailableProducts: boolean
}

// ============================================================================
// FORMATTERS
// ============================================================================

const TIER_LABELS: Record<CreditTier, string> = {
  excellent: 'Excellent',
  good: 'Good',
  fair: 'Fair',
  poor: 'Poor',
  very_poor: 'Very Poor',
}

const TIER_COLORS: Record<CreditTier, string> = {
  excellent: 'var(--profit)',
  good: 'var(--profit)',
  fair: 'var(--amber)',
  poor: 'var(--warning)',
  very_poor: 'var(--loss)',
}

const STATUS_LABELS: Record<LoanStatus, string> = {
  active: 'Active',
  paid_off: 'Paid Off',
  late: 'Late',
  delinquent: 'Delinquent',
  default: 'Default',
}

const STATUS_COLORS: Record<LoanStatus, string> = {
  active: 'var(--profit)',
  paid_off: 'var(--amber-dim)',
  late: 'var(--warning)',
  delinquent: 'var(--loss)',
  default: 'var(--loss)',
}

const LOAN_TYPE_LABELS: Record<LoanType, string> = {
  credit_builder: 'Credit Builder',
  personal: 'Personal',
  ship_mortgage: 'Ship Mortgage',
  cargo_line: 'Cargo Line',
}

const LENDER_TYPE_LABELS: Record<string, string> = {
  bank: 'Bank',
  faction: 'Faction Lender',
  trade_finance: 'Trade Finance',
  loan_shark: 'Loan Shark',
}

function formatCredits(amount: number): string {
  return amount.toLocaleString() + ' CGC'
}

function formatRate(rate: number): string {
  return (rate * 100).toFixed(1) + '%'
}

function formatTime(hours: number): string {
  const days = Math.floor(hours / 24)
  if (days > 0) {
    return `${days}d`
  }
  return `${hours}h`
}

function getFactorColor(value: number): string {
  if (value >= 80) return 'var(--profit)'
  if (value >= 50) return 'var(--amber)'
  return 'var(--loss)'
}

function getFactorLabel(value: number): string {
  if (value >= 80) return 'Excellent'
  if (value >= 60) return 'Good'
  if (value >= 40) return 'Fair'
  if (value >= 20) return 'Poor'
  return 'Very Poor'
}

function toDisplayCreditProfile(profile: CreditProfile): DisplayCreditProfile {
  const scoreRange = 850 - 300
  const scorePercent = ((profile.score - 300) / scoreRange) * 100

  // Calculate account age label
  let accountAgeLabel = 'No history'
  if (profile.oldestAccountDate !== null && profile.lastUpdated > 0) {
    const ageDays = Math.floor((profile.lastUpdated - profile.oldestAccountDate) / 24)
    if (ageDays > 365) {
      accountAgeLabel = `${Math.floor(ageDays / 365)}+ years`
    } else if (ageDays > 30) {
      accountAgeLabel = `${Math.floor(ageDays / 30)} months`
    } else {
      accountAgeLabel = `${ageDays} days`
    }
  }

  return {
    score: profile.score,
    tier: profile.tier,
    tierLabel: TIER_LABELS[profile.tier],
    tierColor: TIER_COLORS[profile.tier],
    scorePercent,
    historyCount: profile.history.length,
    inquiryCount: profile.inquiries.length,
    accountAgeLabel,
  }
}

function toDisplayScoreFactors(factors: ScoreFactors): DisplayScoreFactors {
  return {
    paymentHistory: {
      value: factors.paymentHistory,
      label: getFactorLabel(factors.paymentHistory),
      color: getFactorColor(factors.paymentHistory),
      weight: '35%',
    },
    creditUtilization: {
      value: factors.creditUtilization,
      label: getFactorLabel(factors.creditUtilization),
      color: getFactorColor(factors.creditUtilization),
      weight: '30%',
    },
    creditAge: {
      value: factors.creditAge,
      label: getFactorLabel(factors.creditAge),
      color: getFactorColor(factors.creditAge),
      weight: '15%',
    },
    creditMix: {
      value: factors.creditMix,
      label: getFactorLabel(factors.creditMix),
      color: getFactorColor(factors.creditMix),
      weight: '10%',
    },
    newCredit: {
      value: factors.newCredit,
      label: getFactorLabel(factors.newCredit),
      color: getFactorColor(factors.newCredit),
      weight: '10%',
    },
  }
}

function toDisplayLoan(
  loan: LoanAccount,
  lenders: Record<string, Lender>
): DisplayLoan {
  const lender = lenders[loan.lenderId]
  const product = lender?.products.find(p => p.id === loan.productId)
  const progress = ((loan.principal - loan.balance) / loan.principal) * 100

  return {
    id: loan.id,
    lenderName: lender?.name ?? 'Unknown',
    productName: product?.name ?? 'Loan',
    principal: loan.principal,
    principalFormatted: formatCredits(loan.principal),
    balance: loan.balance,
    balanceFormatted: formatCredits(loan.balance),
    rate: loan.rate,
    rateFormatted: formatRate(loan.rate),
    weeklyPayment: loan.weeklyPayment,
    weeklyPaymentFormatted: formatCredits(Math.ceil(loan.weeklyPayment)),
    status: loan.status,
    statusLabel: STATUS_LABELS[loan.status],
    statusColor: STATUS_COLORS[loan.status],
    nextPaymentDue: loan.nextPaymentDue,
    nextPaymentFormatted: formatTime(loan.nextPaymentDue),
    daysLate: loan.daysLate,
    progress,
  }
}

function toDisplayLoanProduct(
  product: LoanProduct,
  profile: CreditProfile,
  totalDebt: number,
  currentTime: number
): DisplayLoanProduct {
  let meetsRequirements = true
  let requirementReason: string | undefined

  // Check credit score minimum
  if (profile.score < product.requirements.minCreditScore) {
    meetsRequirements = false
    requirementReason = `Requires ${product.requirements.minCreditScore}+ credit score`
  }

  // Check credit score maximum (for credit builder)
  if (product.requirements.maxCreditScore !== undefined && profile.score > product.requirements.maxCreditScore) {
    meetsRequirements = false
    requirementReason = `Score too high (max ${product.requirements.maxCreditScore})`
  }

  // Check existing debt (for credit builder)
  if (product.requirements.maxExistingDebt !== undefined && totalDebt > product.requirements.maxExistingDebt) {
    meetsRequirements = false
    requirementReason = 'Cannot have existing debt'
  }

  // Check account age
  if (product.requirements.minAccountAge > 0 && profile.oldestAccountDate !== null) {
    const accountAgeDays = Math.floor((currentTime - profile.oldestAccountDate) / 24)
    if (accountAgeDays < product.requirements.minAccountAge) {
      meetsRequirements = false
      requirementReason = `Requires ${product.requirements.minAccountAge}+ days credit history`
    }
  } else if (product.requirements.minAccountAge > 0 && profile.oldestAccountDate === null) {
    meetsRequirements = false
    requirementReason = `Requires ${product.requirements.minAccountAge}+ days credit history`
  }

  return {
    id: product.id,
    name: product.name,
    type: product.type,
    typeLabel: LOAN_TYPE_LABELS[product.type],
    minAmount: product.minAmount,
    maxAmount: product.maxAmount,
    minAmountFormatted: formatCredits(product.minAmount),
    maxAmountFormatted: formatCredits(product.maxAmount),
    baseRate: product.baseRate,
    baseRateFormatted: formatRate(product.baseRate),
    termMin: product.termDays.min,
    termMax: product.termDays.max,
    termLabel: `${product.termDays.min}-${product.termDays.max} days`,
    requirements: product.requirements,
    collateralRequired: product.collateralRequired,
    meetsRequirements,
    requirementReason,
  }
}

function toDisplayLender(
  lender: Lender,
  profile: CreditProfile,
  totalDebt: number,
  currentTime: number
): DisplayLender {
  const products = lender.products.map(p =>
    toDisplayLoanProduct(p, profile, totalDebt, currentTime)
  )

  return {
    id: lender.id,
    name: lender.name,
    type: lender.type,
    typeLabel: LENDER_TYPE_LABELS[lender.type] ?? lender.type,
    products,
    hasAvailableProducts: products.some(p => p.meetsRequirements),
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseBankingOptions {
  /** Enable polling */
  poll?: boolean
}

export interface UseBankingResult {
  /** Credit profile display data */
  credit: DisplayCreditProfile | null
  /** Score factors breakdown */
  factors: DisplayScoreFactors | null
  /** Active and recent loans */
  loans: DisplayLoan[]
  /** Active loans only */
  activeLoans: DisplayLoan[]
  /** Available lenders */
  lenders: DisplayLender[]
  /** Summary stats */
  totalDebt: number
  totalDebtFormatted: string
  weeklyPayments: number
  weeklyPaymentsFormatted: string
  hasActiveLoans: boolean
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for banking and finance data
 */
export function useBanking(options: UseBankingOptions = {}): UseBankingResult {
  const { poll = false } = options
  const sessionId = useActiveSession()

  // Fetch finance and lender state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null

    const [financeData, lendersData, gameTime] = await Promise.all([
      api.queryState<FinanceState | undefined>(sessionId, 'player.finance'),
      api.queryState<Record<string, Lender>>(sessionId, 'lenders'),
      api.queryState<number>(sessionId, 'time'),
    ])

    // Also get score factors via the credit module calculation
    // We'll approximate it from the profile data
    let scoreFactors: ScoreFactors | null = null
    if (financeData?.credit) {
      // Calculate factors from profile (simplified - real calc is in core)
      const profile = financeData.credit
      const utilization = financeData.creditUtilization

      // Approximate factor scores based on profile state
      const hasHistory = profile.history.length > 0
      scoreFactors = {
        paymentHistory: hasHistory ? Math.min(100, 63.6 + profile.history.length * 2) : 63.6,
        creditUtilization: utilization > 0.3 ? Math.max(0, 70 - (utilization - 0.3) * 100) : (hasHistory ? 100 : 63.6),
        creditAge: profile.oldestAccountDate !== null ? Math.min(90, 30 + profile.history.length * 2) : 30,
        creditMix: Math.min(90, 50 + new Set(profile.history.map((e: any) => e.lenderId)).size * 10),
        newCredit: Math.max(0, 80 - profile.inquiries.length * 10),
      }
    }

    return { finance: financeData, lenders: lendersData, time: gameTime, scoreFactors }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `banking-${sessionId}` : null,
    fetcher,
    {
      revalidateOnFocus: true,
      refreshInterval: poll ? 5000 : undefined,
    }
  )

  // Transform to display format
  const result = useMemo(() => {
    const empty: Omit<UseBankingResult, 'isLoading' | 'error' | 'refresh'> = {
      credit: null,
      factors: null,
      loans: [],
      activeLoans: [],
      lenders: [],
      totalDebt: 0,
      totalDebtFormatted: '0 CGC',
      weeklyPayments: 0,
      weeklyPaymentsFormatted: '0 CGC',
      hasActiveLoans: false,
    }

    if (!data?.finance || !data?.lenders) {
      return empty
    }

    const { finance, lenders, time, scoreFactors } = data
    const credit = toDisplayCreditProfile(finance.credit)
    const factors = scoreFactors ? toDisplayScoreFactors(scoreFactors) : null

    // Transform loans
    const loans = Object.values(finance.loans).map(loan =>
      toDisplayLoan(loan, lenders)
    )
    const activeLoans = loans.filter(l => l.status === 'active' || l.status === 'late' || l.status === 'delinquent')

    // Transform lenders
    const displayLenders = Object.values(lenders).map(lender =>
      toDisplayLender(lender, finance.credit, finance.totalDebt, time)
    )

    return {
      credit,
      factors,
      loans,
      activeLoans,
      lenders: displayLenders,
      totalDebt: finance.totalDebt,
      totalDebtFormatted: formatCredits(finance.totalDebt),
      weeklyPayments: finance.weeklyPayments,
      weeklyPaymentsFormatted: formatCredits(Math.ceil(finance.weeklyPayments)),
      hasActiveLoans: activeLoans.length > 0,
    }
  }, [data])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    ...result,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for banking (for cache invalidation)
 */
export function getBankingKey(sessionId: string | null): string | null {
  return sessionId ? `banking-${sessionId}` : null
}
