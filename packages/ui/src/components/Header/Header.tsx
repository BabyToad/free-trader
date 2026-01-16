import { Icon } from '../Icon'
import { NewsTicker } from '../NewsTicker'
import { TimeControls } from '../TimeControls'
import styles from './Header.module.css'

type GameSpeed = 0 | 1 | 2 | 3

interface HeaderProps {
  /** Current game time display */
  time?: string
  /** Current game speed */
  speed?: GameSpeed
  /** Callback when speed changes */
  onSpeedChange?: (speed: GameSpeed) => void
  /** Player credits */
  credits?: number
  /** Ship name */
  shipName?: string
  /** Ship location or travel status */
  location?: string
  /** Whether ship is in transit */
  inTransit?: boolean
  /** Alert count (general alerts) */
  alerts?: number
  /** Pending event count (events requiring response) */
  pendingEvents?: number
  /** Handler for news headline clicks */
  onNewsClick?: (headlineId: string) => void
  /** Handler for viewing all news */
  onViewNews?: () => void
}

/**
 * Header Component
 * Top status bar showing time, credits, ship status, news ticker, and alerts
 */
export function Header({
  time = '---',
  speed = 0,
  onSpeedChange,
  credits = 0,
  shipName,
  location,
  inTransit = false,
  alerts = 0,
  pendingEvents = 0,
  onNewsClick,
  onViewNews
}: HeaderProps) {
  const totalAlerts = alerts + pendingEvents

  return (
    <header className={styles.header}>
      {/* Left: Game title, time, and controls */}
      <div className={styles.section}>
        <h1 className={styles.title}>Free Trader</h1>
        <div className={styles.divider} />
        <div className={styles.stat}>
          <span className={styles.label}>Time</span>
          <span className={styles.value}>{time}</span>
        </div>
        {onSpeedChange && (
          <>
            <div className={styles.divider} />
            <TimeControls
              speed={speed}
              onSpeedChange={onSpeedChange}
            />
          </>
        )}
      </div>

      {/* Center: News ticker */}
      <div className={styles.tickerSection}>
        <NewsTicker count={5} onHeadlineClick={onNewsClick} />
        {onViewNews && (
          <button className={styles.newsButton} onClick={onViewNews} title="View all news (W)">
            <Icon name="news" size="sm" />
          </button>
        )}
      </div>

      {/* Right: Ship, Credits, and alerts */}
      <div className={styles.section}>
        {/* Ship status */}
        {shipName ? (
          <>
            <div className={styles.stat}>
              <Icon name="ship" size="sm" />
              <span className={styles.shipName}>{shipName}</span>
            </div>
            <div className={styles.stat}>
              <span className={inTransit ? styles.inTransit : ''}>
                {inTransit ? '⟿ ' : ''}{location || 'Docked'}
              </span>
            </div>
            <div className={styles.divider} />
          </>
        ) : (
          <>
            <span className={styles.noShip}>No Ship</span>
            <div className={styles.divider} />
          </>
        )}

        {/* Credits */}
        <div className={styles.stat}>
          <Icon name="credits" size="sm" />
          <span className={styles.credits}>
            {credits.toLocaleString()} CGC
          </span>
        </div>

        {/* Alerts and Events */}
        {totalAlerts > 0 && (
          <>
            <div className={styles.divider} />
            {pendingEvents > 0 && (
              <div className={styles.eventBadge} title={`${pendingEvents} event(s) require response`}>
                <Icon name="warning" size="sm" />
                <span>{pendingEvents}</span>
              </div>
            )}
            {alerts > 0 && (
              <div className={styles.alertBadge}>
                <span>{alerts}</span>
              </div>
            )}
          </>
        )}
      </div>
    </header>
  )
}

export default Header
