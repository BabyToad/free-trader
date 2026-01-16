/**
 * FactionsView
 *
 * Displays all factions with player reputation.
 */

import { useState } from 'react'
import { useFactions } from '../../api/hooks'
import { Panel, ReputationBar } from '../../components'
import styles from './FactionsView.module.css'

type FactionType =
  | 'all'
  | 'great_power'
  | 'trading_company'
  | 'criminal'
  | 'pirate'
  | 'military'
  | 'religious'
  | 'mercenary'
  | 'local'

const FACTION_TYPE_LABELS: Record<FactionType, string> = {
  all: 'All Factions',
  great_power: 'Great Powers',
  trading_company: 'Trading Companies',
  criminal: 'Criminal',
  pirate: 'Pirates',
  military: 'Military',
  religious: 'Religious',
  mercenary: 'Mercenary',
  local: 'Local',
}

export function FactionsView() {
  const [filter, setFilter] = useState<FactionType>('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  const { factions, byType, isLoading } = useFactions({
    type: filter === 'all' ? undefined : filter,
    sortBy: 'reputation',
  })

  if (isLoading) {
    return (
      <Panel title="Factions" level="major" ornate scrollable>
        <div className={styles.loading}>Loading factions...</div>
      </Panel>
    )
  }

  const displayFactions = filter === 'all' ? factions : (byType[filter] ?? [])

  return (
    <Panel title="Factions" level="major" ornate scrollable>
      <div className={styles.container}>
        {/* Filter tabs */}
        <div className={styles.filters}>
          {(Object.keys(FACTION_TYPE_LABELS) as FactionType[]).map(type => (
            <button
              key={type}
              className={`${styles.filterButton} ${filter === type ? styles.active : ''}`}
              onClick={() => setFilter(type)}
            >
              {FACTION_TYPE_LABELS[type]}
              {type !== 'all' && byType[type] && (
                <span className={styles.count}>({byType[type].length})</span>
              )}
            </button>
          ))}
        </div>

        {/* Faction list */}
        <div className={styles.factionList}>
          {displayFactions.map(faction => (
            <div
              key={faction.id}
              className={`${styles.factionCard} ${expanded === faction.id ? styles.expanded : ''}`}
              onClick={() => setExpanded(expanded === faction.id ? null : faction.id)}
            >
              <div className={styles.factionHeader}>
                <div className={styles.factionInfo}>
                  <span className={styles.factionName}>{faction.name}</span>
                  <span className={`${styles.factionType} ${styles[faction.type]}`}>
                    {faction.type.replace('_', ' ')}
                  </span>
                </div>
                <div className={styles.reputationDisplay}>
                  <span className={`${styles.tierBadge} ${styles[faction.reputationTier]}`}>
                    {faction.reputationLabel}
                  </span>
                </div>
              </div>

              <div className={styles.reputationBar}>
                <ReputationBar
                  value={faction.reputation}
                  tier={faction.reputationTier}
                  compact
                />
              </div>

              {expanded === faction.id && (
                <div className={styles.factionDetails}>
                  <p className={styles.description}>{faction.description}</p>

                  <div className={styles.stats}>
                    {faction.headquartersName && (
                      <div className={styles.stat}>
                        <span className={styles.statLabel}>Headquarters:</span>
                        <span className={styles.statValue}>{faction.headquartersName}</span>
                      </div>
                    )}
                    <div className={styles.stat}>
                      <span className={styles.statLabel}>Base Trade Modifier:</span>
                      <span className={styles.statValue}>{faction.tradeModifierPercent}</span>
                    </div>
                    <div className={styles.stat}>
                      <span className={styles.statLabel}>Your Price Modifier:</span>
                      <span className={`${styles.statValue} ${faction.priceModifier < 1 ? styles.good : faction.priceModifier > 1 ? styles.bad : ''}`}>
                        {faction.priceModifierPercent}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {displayFactions.length === 0 && (
          <div className={styles.empty}>No factions found.</div>
        )}
      </div>
    </Panel>
  )
}

export default FactionsView
