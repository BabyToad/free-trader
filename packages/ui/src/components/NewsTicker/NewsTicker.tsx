/**
 * NewsTicker Component
 *
 * Scrolling news headlines for the header area.
 * Shows recent news with type-based styling.
 * Uses wayang silhouette icons per aesthetic vision.
 */

import { useNews } from '../../api/hooks'
import { Icon } from '../Icon'
import type { IconName } from '../Icon'
import styles from './NewsTicker.module.css'

interface NewsTickerProps {
  /** Maximum headlines to show */
  count?: number
  /** Click handler for headlines */
  onHeadlineClick?: (headlineId: string) => void
}

/** Map news types to Icon names */
const NEWS_TYPE_ICONS: Record<string, IconName> = {
  market: 'market',
  conflict: 'conflict',
  faction: 'factions',
  political: 'political',
  discovery: 'discovery',
}

/**
 * Get icon name for news type
 */
function getNewsTypeIconName(type: string): IconName {
  return NEWS_TYPE_ICONS[type] || 'news'
}

export function NewsTicker({ count = 5, onHeadlineClick }: NewsTickerProps) {
  const { headlines, isLoading } = useNews({ count, poll: true })

  if (isLoading || headlines.length === 0) {
    return (
      <div className={styles.ticker}>
        <span className={styles.placeholder}>No recent news</span>
      </div>
    )
  }

  return (
    <div className={styles.ticker}>
      <div className={styles.scrollContainer}>
        <div className={styles.headlines}>
          {headlines.map(headline => (
            <button
              key={headline.id}
              className={`${styles.headline} ${styles[headline.type]} ${headline.isExpired ? styles.expired : ''}`}
              onClick={() => onHeadlineClick?.(headline.id)}
              title={headline.description}
            >
              <Icon name={getNewsTypeIconName(headline.type)} size="sm" className={styles.icon} />
              <span className={styles.title}>{headline.title}</span>
              <span className={styles.age}>{headline.ageFormatted}</span>
              {headline.hasActiveEffects && (
                <span className={styles.activeIndicator}>●</span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

export default NewsTicker
