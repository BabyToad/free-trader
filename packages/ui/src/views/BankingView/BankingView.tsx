/**
 * BankingView
 *
 * Displays credit score, loans, and available lenders.
 */

import { useState, useCallback } from 'react'
import { useBanking, useCommand } from '../../api/hooks'
import { Panel, Button, Icon, Spinner } from '../../components'
import type { DisplayLoan, DisplayLender, DisplayLoanProduct } from '../../api/hooks'
import styles from './BankingView.module.css'

type BankingTab = 'overview' | 'loans' | 'lenders'

export function BankingView() {
  const {
    credit,
    factors,
    loans,
    activeLoans,
    lenders,
    totalDebt,
    totalDebtFormatted,
    weeklyPayments,
    weeklyPaymentsFormatted,
    hasActiveLoans,
    isLoading,
    refresh,
  } = useBanking({ poll: true })

  const { execute } = useCommand()
  const [tab, setTab] = useState<BankingTab>('overview')
  const [applyingLoan, setApplyingLoan] = useState<{ lenderId: string; product: DisplayLoanProduct } | null>(null)
  const [confirmPayoff, setConfirmPayoff] = useState<{ loanId: string; balance: string } | null>(null)

  const handlePayLoan = useCallback(async (loanId: string, amount?: number) => {
    const command = amount ? `pay_loan ${loanId} ${amount}` : `pay_loan ${loanId}`
    await execute(command)
    refresh()
  }, [execute, refresh])

  const handlePayoffLoan = useCallback((loanId: string, balance: string) => {
    setConfirmPayoff({ loanId, balance })
  }, [])

  const handleConfirmPayoff = useCallback(async () => {
    if (confirmPayoff) {
      await execute(`payoff_loan ${confirmPayoff.loanId}`)
      setConfirmPayoff(null)
      refresh()
    }
  }, [confirmPayoff, execute, refresh])

  const handleCancelPayoff = useCallback(() => {
    setConfirmPayoff(null)
  }, [])

  const handleApplyLoan = useCallback((lenderId: string, product: DisplayLoanProduct) => {
    setApplyingLoan({ lenderId, product })
  }, [])

  const handleCloseApplication = useCallback(() => {
    setApplyingLoan(null)
  }, [])

  const handleSubmitApplication = useCallback(async (lenderId: string, productId: string, amount: number, termDays: number) => {
    await execute(`apply_loan ${lenderId} ${productId} ${amount} ${termDays}`)
    setApplyingLoan(null)
    refresh()
  }, [execute, refresh])

  if (isLoading && !credit) {
    return (
      <Panel title="Banking" level="major" ornate scrollable>
        <div className={styles.loading}>
          <Spinner size="md" label="Loading financial data..." />
        </div>
      </Panel>
    )
  }

  if (!credit) {
    return (
      <Panel title="Banking" level="major" ornate scrollable>
        <div className={styles.empty}>
          <Icon name="credits" size="lg" />
          <p>No financial profile found. Buy a ship to establish credit.</p>
        </div>
      </Panel>
    )
  }

  return (
    <div className={styles.container}>
      <Panel title="Banking" level="major" ornate scrollable>
        {/* Tabs */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${tab === 'overview' ? styles.active : ''}`}
            onClick={() => setTab('overview')}
          >
            Credit Report
          </button>
          <button
            className={`${styles.tab} ${tab === 'loans' ? styles.active : ''}`}
            onClick={() => setTab('loans')}
          >
            Loans
            {activeLoans.length > 0 && <span className={styles.badge}>{activeLoans.length}</span>}
          </button>
          <button
            className={`${styles.tab} ${tab === 'lenders' ? styles.active : ''}`}
            onClick={() => setTab('lenders')}
          >
            Apply for Credit
          </button>
        </div>

        {/* Tab Content */}
        {tab === 'overview' && (
          <CreditOverview
            credit={credit}
            factors={factors}
            totalDebt={totalDebt}
            totalDebtFormatted={totalDebtFormatted}
            weeklyPayments={weeklyPayments}
            weeklyPaymentsFormatted={weeklyPaymentsFormatted}
            hasActiveLoans={hasActiveLoans}
          />
        )}

        {tab === 'loans' && (
          <LoansSection
            loans={loans}
            activeLoans={activeLoans}
            onPay={handlePayLoan}
            onPayoff={handlePayoffLoan}
          />
        )}

        {tab === 'lenders' && (
          <LendersSection
            lenders={lenders}
            onApply={handleApplyLoan}
          />
        )}
      </Panel>

      {/* Loan Application Modal */}
      {applyingLoan && (
        <LoanApplicationModal
          lenderId={applyingLoan.lenderId}
          product={applyingLoan.product}
          onClose={handleCloseApplication}
          onSubmit={handleSubmitApplication}
        />
      )}

      {/* Payoff Confirmation Modal */}
      {confirmPayoff && (
        <div className={styles.modalOverlay} onClick={handleCancelPayoff}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Confirm Payoff</h3>
              <button className={styles.modalClose} onClick={handleCancelPayoff}>
                <Icon name="close" />
              </button>
            </div>
            <div className={styles.modalBody}>
              <p>Pay off the entire loan balance of <strong>{confirmPayoff.balance}</strong>?</p>
              <p style={{ color: 'var(--amber-dim)', fontSize: 'var(--text-sm)', marginTop: 'var(--space-2)' }}>
                This will deduct funds from your account immediately.
              </p>
            </div>
            <div className={styles.modalFooter}>
              <Button variant="secondary" onClick={handleCancelPayoff}>
                Cancel
              </Button>
              <Button onClick={handleConfirmPayoff}>
                Pay Off Loan
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/**
 * Credit Overview Tab
 */
interface CreditOverviewProps {
  credit: NonNullable<ReturnType<typeof useBanking>['credit']>
  factors: ReturnType<typeof useBanking>['factors']
  totalDebt: number
  totalDebtFormatted: string
  weeklyPayments: number
  weeklyPaymentsFormatted: string
  hasActiveLoans: boolean
}

function CreditOverview({
  credit,
  factors,
  totalDebtFormatted,
  weeklyPaymentsFormatted,
  hasActiveLoans,
}: CreditOverviewProps) {
  return (
    <>
      <div className={styles.creditReport}>
        {/* Credit Score Card */}
        <Panel level="group">
          <div className={styles.scoreCard}>
            <div className={styles.scoreValue} style={{ color: credit.tierColor }}>
              {credit.score}
            </div>
            <div className={styles.scoreTier} style={{ color: credit.tierColor }}>
              {credit.tierLabel}
            </div>
            <div className={styles.scoreBar}>
              <div
                className={styles.scoreBarFill}
                style={{
                  width: `${credit.scorePercent}%`,
                  background: `linear-gradient(to right, var(--loss), var(--warning), var(--amber), var(--profit))`,
                }}
              />
              <div
                className={styles.scoreBarMarker}
                style={{ left: `${credit.scorePercent}%` }}
              />
            </div>
            <div className={styles.scoreRange}>
              <span>300</span>
              <span>850</span>
            </div>
          </div>
        </Panel>

        {/* Score Factors Card */}
        {factors && (
          <Panel level="group">
            <div className={styles.factorsCard}>
              <ScoreFactor
                name="Payment History"
                value={factors.paymentHistory.value}
                color={factors.paymentHistory.color}
                weight={factors.paymentHistory.weight}
              />
              <ScoreFactor
                name="Credit Utilization"
                value={factors.creditUtilization.value}
                color={factors.creditUtilization.color}
                weight={factors.creditUtilization.weight}
              />
              <ScoreFactor
                name="Credit Age"
                value={factors.creditAge.value}
                color={factors.creditAge.color}
                weight={factors.creditAge.weight}
              />
              <ScoreFactor
                name="Credit Mix"
                value={factors.creditMix.value}
                color={factors.creditMix.color}
                weight={factors.creditMix.weight}
              />
              <ScoreFactor
                name="New Credit"
                value={factors.newCredit.value}
                color={factors.newCredit.color}
                weight={factors.newCredit.weight}
              />
            </div>
          </Panel>
        )}
      </div>

      {/* Summary Stats */}
      {hasActiveLoans && (
        <div className={styles.summary}>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Total Debt</span>
            <span className={styles.summaryValue}>{totalDebtFormatted}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Weekly Payments</span>
            <span className={styles.summaryValue}>{weeklyPaymentsFormatted}</span>
          </div>
          <div className={styles.summaryItem}>
            <span className={styles.summaryLabel}>Credit History</span>
            <span className={styles.summaryValue}>{credit.accountAgeLabel}</span>
          </div>
        </div>
      )}

      {!hasActiveLoans && (
        <div className={styles.empty}>
          <Icon name="credits" size="md" />
          <p>No active debt. Apply for credit to build your score!</p>
        </div>
      )}
    </>
  )
}

/**
 * Score Factor Bar
 */
function ScoreFactor({
  name,
  value,
  color,
  weight,
}: {
  name: string
  value: number
  color: string
  weight: string
}) {
  return (
    <div className={styles.factor}>
      <div className={styles.factorHeader}>
        <span className={styles.factorName}>{name}</span>
        <span className={styles.factorWeight}>{weight}</span>
      </div>
      <div className={styles.factorBar}>
        <div
          className={styles.factorBarFill}
          style={{
            width: `${value}%`,
            backgroundColor: color,
          }}
        />
      </div>
      <div className={styles.factorLabel} style={{ color }}>
        {value >= 80 ? 'Excellent' : value >= 60 ? 'Good' : value >= 40 ? 'Fair' : value >= 20 ? 'Poor' : 'Very Poor'}
      </div>
    </div>
  )
}

/**
 * Loans Section
 */
interface LoansSectionProps {
  loans: DisplayLoan[]
  activeLoans: DisplayLoan[]
  onPay: (loanId: string, amount?: number) => void
  onPayoff: (loanId: string, balance: string) => void
}

function LoansSection({ loans, activeLoans, onPay, onPayoff }: LoansSectionProps) {
  const [showAll, setShowAll] = useState(false)

  const displayLoans = showAll ? loans : activeLoans

  if (loans.length === 0) {
    return (
      <div className={styles.empty}>
        <Icon name="credits" size="lg" />
        <p>No loan history. Apply for a Credit Builder loan to get started!</p>
      </div>
    )
  }

  return (
    <div className={styles.loansSection}>
      {loans.length !== activeLoans.length && (
        <div style={{ marginBottom: 'var(--space-3)', textAlign: 'right' }}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setShowAll(!showAll)}
          >
            {showAll ? 'Show Active Only' : `Show All (${loans.length})`}
          </Button>
        </div>
      )}

      <div className={styles.loansList}>
        {displayLoans.map(loan => (
          <LoanCard
            key={loan.id}
            loan={loan}
            onPay={onPay}
            onPayoff={onPayoff}
          />
        ))}
      </div>
    </div>
  )
}

/**
 * Individual Loan Card
 */
function LoanCard({
  loan,
  onPay,
  onPayoff,
}: {
  loan: DisplayLoan
  onPay: (loanId: string, amount?: number) => void
  onPayoff: (loanId: string, balance: string) => void
}) {
  const isActive = loan.status === 'active' || loan.status === 'late' || loan.status === 'delinquent'

  return (
    <div className={styles.loanCard}>
      <div className={styles.loanHeader}>
        <div className={styles.loanName}>
          {loan.productName}
          <span style={{ color: 'var(--amber-dim)', marginLeft: 'var(--space-2)', fontSize: 'var(--text-sm)' }}>
            ({loan.lenderName})
          </span>
        </div>
        <span
          className={styles.loanStatus}
          style={{
            backgroundColor: `${loan.statusColor}22`,
            color: loan.statusColor,
          }}
        >
          {loan.statusLabel}
          {loan.daysLate > 0 && ` (${loan.daysLate}d late)`}
        </span>
      </div>

      <div className={styles.loanDetails}>
        <div className={styles.loanDetail}>
          <span className={styles.loanDetailLabel}>Balance</span>
          <span className={styles.loanDetailValue}>{loan.balanceFormatted}</span>
        </div>
        <div className={styles.loanDetail}>
          <span className={styles.loanDetailLabel}>Rate</span>
          <span className={styles.loanDetailValue}>{loan.rateFormatted}</span>
        </div>
        <div className={styles.loanDetail}>
          <span className={styles.loanDetailLabel}>Weekly</span>
          <span className={styles.loanDetailValue}>{loan.weeklyPaymentFormatted}</span>
        </div>
        <div className={styles.loanDetail}>
          <span className={styles.loanDetailLabel}>Principal</span>
          <span className={styles.loanDetailValue}>{loan.principalFormatted}</span>
        </div>
      </div>

      {isActive && (
        <>
          <div className={styles.loanProgress}>
            <div
              className={styles.loanProgressFill}
              style={{ width: `${loan.progress}%` }}
            />
          </div>
          <div style={{ fontSize: 'var(--text-xs)', color: 'var(--amber-dim)', textAlign: 'right' }}>
            {loan.progress.toFixed(1)}% paid off
          </div>

          <div className={styles.loanActions}>
            <Button size="sm" onClick={() => onPay(loan.id)}>
              Make Payment
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onPayoff(loan.id, loan.balanceFormatted)}>
              Pay Off ({loan.balanceFormatted})
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

/**
 * Lenders Section
 */
interface LendersSectionProps {
  lenders: DisplayLender[]
  onApply: (lenderId: string, product: DisplayLoanProduct) => void
}

function LendersSection({ lenders, onApply }: LendersSectionProps) {
  if (lenders.length === 0) {
    return (
      <div className={styles.empty}>
        <Icon name="credits" size="lg" />
        <p>No lenders available at this location.</p>
      </div>
    )
  }

  return (
    <div className={styles.lendersSection}>
      {lenders.map(lender => (
        <div key={lender.id} className={styles.lenderCard}>
          <div className={styles.lenderHeader}>
            <span className={styles.lenderName}>{lender.name}</span>
            <span className={styles.lenderType}>{lender.typeLabel}</span>
          </div>

          <div className={styles.productsList}>
            {lender.products.map(product => (
              <div
                key={product.id}
                className={`${styles.productCard} ${product.meetsRequirements ? styles.available : styles.locked}`}
              >
                <div className={styles.productInfo}>
                  <span className={styles.productName}>{product.name}</span>
                  <div className={styles.productDetails}>
                    <span>{product.minAmountFormatted} - {product.maxAmountFormatted}</span>
                    <span>{product.termLabel}</span>
                    <span>Base: {product.baseRateFormatted}</span>
                  </div>
                  {!product.meetsRequirements && product.requirementReason && (
                    <span className={styles.productRequirement}>
                      <Icon name="alert" size="sm" /> {product.requirementReason}
                    </span>
                  )}
                  {product.collateralRequired && (
                    <span className={styles.productRequirement}>
                      <Icon name="ship" size="sm" /> Requires ship as collateral
                    </span>
                  )}
                </div>
                <Button
                  size="sm"
                  disabled={!product.meetsRequirements}
                  onClick={() => onApply(lender.id, product)}
                >
                  Apply
                </Button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Loan Application Modal
 */
interface LoanApplicationModalProps {
  lenderId: string
  product: DisplayLoanProduct
  onClose: () => void
  onSubmit: (lenderId: string, productId: string, amount: number, termDays: number) => void
}

function LoanApplicationModal({ lenderId, product, onClose, onSubmit }: LoanApplicationModalProps) {
  const [amount, setAmount] = useState(product.minAmount)
  const [termDays, setTermDays] = useState(product.termMin)

  // Calculate estimated values
  const weeklyRate = product.baseRate / 52
  const totalWeeks = Math.ceil(termDays / 7)
  const weeklyPayment = weeklyRate > 0
    ? (weeklyRate * amount) / (1 - Math.pow(1 + weeklyRate, -totalWeeks))
    : amount / totalWeeks
  const totalInterest = (weeklyPayment * totalWeeks) - amount

  const handleSubmit = () => {
    onSubmit(lenderId, product.id, amount, termDays)
  }

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.modalHeader}>
          <span className={styles.modalTitle}>Apply for {product.name}</span>
          <button className={styles.modalClose} onClick={onClose}>
            <Icon name="close" size="md" />
          </button>
        </div>

        <div className={styles.modalBody}>
          {/* Amount Slider */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Loan Amount</label>
            <input
              type="range"
              className={styles.formSlider}
              min={product.minAmount}
              max={product.maxAmount}
              step={100}
              value={amount}
              onChange={e => setAmount(Number(e.target.value))}
            />
            <input
              type="number"
              className={styles.formInput}
              min={product.minAmount}
              max={product.maxAmount}
              value={amount}
              onChange={e => setAmount(Math.min(product.maxAmount, Math.max(product.minAmount, Number(e.target.value))))}
            />
            <span className={styles.formHint}>
              {product.minAmountFormatted} - {product.maxAmountFormatted}
            </span>
          </div>

          {/* Term Slider */}
          <div className={styles.formGroup}>
            <label className={styles.formLabel}>Loan Term (days)</label>
            <input
              type="range"
              className={styles.formSlider}
              min={product.termMin}
              max={product.termMax}
              step={7}
              value={termDays}
              onChange={e => setTermDays(Number(e.target.value))}
            />
            <input
              type="number"
              className={styles.formInput}
              min={product.termMin}
              max={product.termMax}
              value={termDays}
              onChange={e => setTermDays(Math.min(product.termMax, Math.max(product.termMin, Number(e.target.value))))}
            />
            <span className={styles.formHint}>
              {product.termMin} - {product.termMax} days
            </span>
          </div>

          {/* Loan Preview */}
          <div className={styles.loanPreview}>
            <div className={styles.previewRow}>
              <span className={styles.previewLabel}>Principal:</span>
              <span className={styles.previewValue}>{amount.toLocaleString()} CGC</span>
            </div>
            <div className={styles.previewRow}>
              <span className={styles.previewLabel}>Interest Rate:</span>
              <span className={styles.previewValue}>{product.baseRateFormatted} (estimated)</span>
            </div>
            <div className={styles.previewRow}>
              <span className={styles.previewLabel}>Weekly Payment:</span>
              <span className={`${styles.previewValue} ${styles.highlight}`}>
                {Math.ceil(weeklyPayment).toLocaleString()} CGC
              </span>
            </div>
            <div className={styles.previewRow}>
              <span className={styles.previewLabel}>Total Interest:</span>
              <span className={`${styles.previewValue} ${styles.warning}`}>
                {Math.ceil(totalInterest).toLocaleString()} CGC
              </span>
            </div>
            <div className={styles.previewRow}>
              <span className={styles.previewLabel}>Total Repayment:</span>
              <span className={styles.previewValue}>
                {Math.ceil(amount + totalInterest).toLocaleString()} CGC
              </span>
            </div>
          </div>
        </div>

        <div className={styles.modalFooter}>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>
            Submit Application
          </Button>
        </div>
      </div>
    </div>
  )
}

export default BankingView
