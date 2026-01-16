/**
 * ContrabandBadge Component
 *
 * Warning indicator for contraband cargo and inspection risk.
 * Uses wayang silhouette icons per aesthetic vision.
 */

import { useContraband } from '../../api/hooks'
import { Icon } from '../Icon'
import styles from './ContrabandBadge.module.css'

interface ContrabandBadgeProps {
  /** Show detailed info on hover/click */
  expandable?: boolean
  /** Compact mode (icon only) */
  compact?: boolean
}

export function ContrabandBadge({
  expandable = true,
  compact = false,
}: ContrabandBadgeProps) {
  const { status, hasContraband, isAtRisk } = useContraband()

  // Don't render if no contraband
  if (!hasContraband || !status) {
    return null
  }

  return (
    <div
      className={`${styles.badge} ${compact ? styles.compact : ''} ${isAtRisk ? styles.atRisk : ''}`}
      title={
        expandable
          ? `Carrying ${status.items.length} illegal item(s). Inspection risk: ${Math.round(status.inspectionRisk * 100)}%`
          : undefined
      }
    >
      <Icon name="smuggling" size="sm" className={styles.icon} />
      {!compact && (
        <>
          <span className={styles.label}>CONTRABAND</span>
          <span className={`${styles.risk} ${styles[status.inspectionRiskLabel]}`}>
            {status.inspectionRiskLabel.toUpperCase()}
          </span>
        </>
      )}

      {expandable && !compact && (
        <div className={styles.tooltip}>
          <div className={styles.tooltipHeader}>Contraband Warning</div>
          <div className={styles.tooltipContent}>
            <div className={styles.items}>
              {status.items.map(item => (
                <div key={item.commodityId} className={styles.item}>
                  <span>{item.name}</span>
                  <span className={styles.quantity}>×{item.quantity}</span>
                </div>
              ))}
            </div>
            <div className={styles.stats}>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Law Level:</span>
                <span className={styles.statValue}>
                  {status.lawLevelLabel.toUpperCase()} ({status.currentLawLevel})
                </span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Inspection Risk:</span>
                <span className={`${styles.statValue} ${styles[status.inspectionRiskLabel]}`}>
                  {Math.round(status.inspectionRisk * 100)}%
                </span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statLabel}>Potential Fine:</span>
                <span className={styles.statValue}>{status.potentialFine} CGC</span>
              </div>
              {status.dominantFactionName && (
                <div className={styles.stat}>
                  <span className={styles.statLabel}>Rep Loss:</span>
                  <span className={styles.statValue}>
                    -{status.potentialRepLoss} with {status.dominantFactionName}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default ContrabandBadge
