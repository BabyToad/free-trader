/**
 * ReputationBar Component
 *
 * Visual bar showing faction reputation from -100 to +100.
 * Color-coded by reputation tier.
 */

import styles from './ReputationBar.module.css'

interface ReputationBarProps {
  /** Reputation value (-100 to 100) */
  value: number
  /** Reputation tier */
  tier: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'
  /** Show numeric value */
  showValue?: boolean
  /** Compact mode (smaller) */
  compact?: boolean
}

export function ReputationBar({
  value,
  tier,
  showValue = true,
  compact = false,
}: ReputationBarProps) {
  // Normalize value to 0-100 percentage for bar position
  // -100 = 0%, 0 = 50%, 100 = 100%
  const percentage = ((value + 100) / 200) * 100

  return (
    <div className={`${styles.container} ${compact ? styles.compact : ''}`}>
      <div className={styles.track}>
        {/* Negative zone (left half) */}
        <div className={styles.negativeZone} />
        {/* Positive zone (right half) */}
        <div className={styles.positiveZone} />
        {/* Center marker */}
        <div className={styles.centerMark} />
        {/* Current position marker */}
        <div
          className={`${styles.marker} ${styles[tier]}`}
          style={{ left: `${percentage}%` }}
        />
      </div>
      {showValue && (
        <span className={`${styles.value} ${styles[tier]}`}>
          {value > 0 ? '+' : ''}{value}
        </span>
      )}
    </div>
  )
}

export default ReputationBar
