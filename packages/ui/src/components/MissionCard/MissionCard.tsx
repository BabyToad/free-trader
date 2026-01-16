/**
 * MissionCard Component
 *
 * Displays a mission with status, rewards, and actions.
 * Uses wayang silhouette icons per aesthetic vision.
 */

import type { DisplayMission } from '../../api/types'
import { Button } from '../Button'
import { Icon } from '../Icon'
import type { IconName } from '../Icon'
import styles from './MissionCard.module.css'

interface MissionCardProps {
  /** Mission data */
  mission: DisplayMission
  /** Accept mission callback (for available missions) */
  onAccept?: (missionId: string) => void
  /** Abandon mission callback (for active missions) */
  onAbandon?: (missionId: string) => void
  /** Compact display mode */
  compact?: boolean
}

/** Map mission types to Icon names */
const MISSION_TYPE_ICONS: Record<string, IconName> = {
  cargo_delivery: 'delivery',
  smuggling_run: 'smuggling',
  passenger_transport: 'person',
  courier: 'courier',
  salvage: 'salvage',
}

/**
 * Get icon name for mission type
 */
function getMissionTypeIconName(type: string): IconName {
  return MISSION_TYPE_ICONS[type] || 'clipboard'
}

/**
 * Get status badge color
 */
function getStatusColor(status: string): string {
  switch (status) {
    case 'available':
      return 'info'
    case 'active':
      return 'warning'
    case 'completed':
      return 'profit'
    case 'failed':
    case 'abandoned':
      return 'loss'
    default:
      return ''
  }
}

export function MissionCard({
  mission,
  onAccept,
  onAbandon,
  compact = false,
}: MissionCardProps) {
  return (
    <div
      className={`${styles.card} ${styles[mission.status]} ${compact ? styles.compact : ''} ${mission.isUrgent ? styles.urgent : ''}`}
    >
      <div className={styles.header}>
        <Icon name={getMissionTypeIconName(mission.type)} size="md" className={styles.icon} />
        <span className={styles.title}>{mission.title}</span>
        <span className={`${styles.status} ${styles[getStatusColor(mission.status)]}`}>
          {mission.status.toUpperCase()}
        </span>
      </div>

      {!compact && (
        <p className={styles.description}>{mission.description}</p>
      )}

      <div className={styles.details}>
        <div className={styles.row}>
          <span className={styles.label}>Faction:</span>
          <span className={styles.value}>{mission.factionName}</span>
        </div>

        {mission.destinationName && (
          <div className={styles.row}>
            <span className={styles.label}>Destination:</span>
            <span className={styles.value}>{mission.destinationName}</span>
          </div>
        )}

        {mission.cargo && (
          <div className={styles.row}>
            <span className={styles.label}>Cargo:</span>
            <span className={styles.value}>
              {mission.cargo.quantity}× {mission.cargo.commodityName}
            </span>
          </div>
        )}

        <div className={styles.row}>
          <span className={styles.label}>Deadline:</span>
          <span className={`${styles.value} ${mission.isUrgent ? styles.urgentText : ''}`}>
            {mission.timeRemainingFormatted}
          </span>
        </div>
      </div>

      <div className={styles.rewards}>
        <div className={styles.reward}>
          <span className={styles.rewardLabel}>Reward:</span>
          <span className={styles.credits}>{mission.reward.creditsFormatted}</span>
        </div>
        <div className={styles.reward}>
          <span className={styles.rewardLabel}>Rep:</span>
          <span className={styles.reputation}>+{mission.reward.reputation}</span>
        </div>
      </div>

      {(onAccept || onAbandon) && (
        <div className={styles.actions}>
          {mission.status === 'available' && onAccept && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => onAccept(mission.id)}
            >
              Accept
            </Button>
          )}
          {mission.status === 'active' && onAbandon && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => onAbandon(mission.id)}
            >
              Abandon
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

export default MissionCard
