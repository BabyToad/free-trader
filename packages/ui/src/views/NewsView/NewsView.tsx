/**
 * NewsView
 *
 * Full news history with filtering and effect tracking.
 * Styled per aesthetic vision: amber-on-dark, brass accents, wayang silhouettes.
 */

import { useState } from 'react'
import { useNews } from '../../api/hooks'
import { Panel, Icon } from '../../components'
import type { IconName } from '../../components/Icon'
import styles from './NewsView.module.css'

type NewsType = 'all' | 'market' | 'faction' | 'discovery' | 'conflict' | 'political'

const NEWS_TYPE_LABELS: Record<NewsType, string> = {
  all: 'All News',
  market: 'Market',
  faction: 'Faction',
  conflict: 'Conflict',
  political: 'Political',
  discovery: 'Discovery',
}

/** Map news types to Icon names */
const NEWS_TYPE_ICONS: Record<string, IconName> = {
  market: 'market',
  conflict: 'conflict',
  faction: 'factions',
  political: 'political',
  discovery: 'discovery',
}

export function NewsView() {
  const [filter, setFilter] = useState<NewsType>('all')
  const { headlines, activeEffects, isLoading } = useNews({ count: 50, poll: true })

  const filteredHeadlines =
    filter === 'all'
      ? headlines
      : headlines.filter(h => h.type === filter)

  if (isLoading) {
    return (
      <Panel title="News" level="major" ornate scrollable>
        <div className={styles.loading}>Loading news...</div>
      </Panel>
    )
  }

  return (
    <Panel title="Galactic News Network" level="major" ornate scrollable>
      <div className={styles.container}>
        {/* Active effects summary */}
        {activeEffects.length > 0 && (
          <div className={styles.effectsPanel}>
            <h4 className={styles.effectsTitle}>Active Effects</h4>
            <div className={styles.effects}>
              {activeEffects.map((effect, i) => (
                <div key={i} className={`${styles.effect} ${styles[effect.type]}`}>
                  <span className={styles.effectDesc}>{effect.description}</span>
                  <span className={styles.effectTarget}>{effect.target}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Filter tabs */}
        <div className={styles.filters}>
          {(Object.keys(NEWS_TYPE_LABELS) as NewsType[]).map(type => (
            <button
              key={type}
              className={`${styles.filterButton} ${filter === type ? styles.active : ''}`}
              onClick={() => setFilter(type)}
            >
              {type !== 'all' && NEWS_TYPE_ICONS[type] && (
                <Icon name={NEWS_TYPE_ICONS[type]} size="sm" className={styles.filterIcon} />
              )}
              {NEWS_TYPE_LABELS[type]}
            </button>
          ))}
        </div>

        {/* News list */}
        <div className={styles.newsList}>
          {filteredHeadlines.length === 0 ? (
            <div className={styles.empty}>No news available.</div>
          ) : (
            filteredHeadlines.map(headline => (
              <article
                key={headline.id}
                className={`${styles.newsItem} ${styles[headline.type]} ${headline.isExpired ? styles.expired : ''}`}
              >
                <div className={styles.newsHeader}>
                  <span className={styles.newsIcon}>
                    <Icon
                      name={NEWS_TYPE_ICONS[headline.type] || 'news'}
                      size="md"
                    />
                  </span>
                  <span className={styles.newsType}>{headline.type}</span>
                  <span className={styles.newsAge}>{headline.ageFormatted}</span>
                  {headline.hasActiveEffects && (
                    <span className={styles.activeIndicator} title="Has active effects">
                      [ACTIVE]
                    </span>
                  )}
                </div>
                <h3 className={styles.newsTitle}>{headline.title}</h3>
                <p className={styles.newsDescription}>{headline.description}</p>
                {(headline.locationId || headline.factionId || headline.commodityId) && (
                  <div className={styles.newsTags}>
                    {headline.locationId && (
                      <span className={styles.tag}>
                        <Icon name="location" size="sm" />
                        {headline.locationId}
                      </span>
                    )}
                    {headline.factionId && (
                      <span className={styles.tag}>
                        <Icon name="factions" size="sm" />
                        {headline.factionId}
                      </span>
                    )}
                    {headline.commodityId && (
                      <span className={styles.tag}>
                        <Icon name="commodity" size="sm" />
                        {headline.commodityId}
                      </span>
                    )}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </div>
    </Panel>
  )
}

export default NewsView
