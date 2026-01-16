/**
 * MissionsView
 *
 * Displays available, active, and completed missions.
 */

import { useState } from 'react'
import { useMissions, useCommand } from '../../api/hooks'
import { Panel, MissionCard } from '../../components'
import styles from './MissionsView.module.css'

type MissionTab = 'available' | 'active' | 'completed'

export function MissionsView() {
  const { available, active, completed, activeCount, isLoading, refresh } = useMissions({ poll: true })
  // Default to available tab if no active missions
  const [tab, setTab] = useState<MissionTab>(() => 'available')
  const { execute } = useCommand()

  const handleAccept = async (missionId: string) => {
    await execute(`accept_mission ${missionId}`)
    refresh()
  }

  const handleAbandon = async (missionId: string) => {
    if (confirm('Are you sure you want to abandon this mission? You will lose reputation.')) {
      await execute(`abandon_mission ${missionId}`)
      refresh()
    }
  }

  if (isLoading) {
    return (
      <Panel title="Missions" level="major" ornate scrollable>
        <div className={styles.loading}>Loading missions...</div>
      </Panel>
    )
  }

  const missions = tab === 'available' ? available : tab === 'active' ? active : completed

  return (
    <Panel title="Missions" level="major" ornate scrollable>
      <div className={styles.container}>
        {/* Tab navigation */}
        <div className={styles.tabs}>
          <button
            className={`${styles.tab} ${tab === 'active' ? styles.active : ''}`}
            onClick={() => setTab('active')}
          >
            Active
            {activeCount > 0 && <span className={styles.badge}>{activeCount}</span>}
          </button>
          <button
            className={`${styles.tab} ${tab === 'available' ? styles.active : ''}`}
            onClick={() => setTab('available')}
          >
            Available
            {available.length > 0 && (
              <span className={styles.badge}>{available.length}</span>
            )}
          </button>
          <button
            className={`${styles.tab} ${tab === 'completed' ? styles.active : ''}`}
            onClick={() => setTab('completed')}
          >
            History
          </button>
        </div>

        {/* Mission limit warning */}
        {tab === 'available' && activeCount >= 5 && (
          <div className={styles.warning}>
            You have reached the maximum of 5 active missions.
          </div>
        )}

        {/* Mission list */}
        <div className={styles.missionList}>
          {missions.length === 0 ? (
            <div className={styles.empty}>
              {tab === 'available'
                ? 'No missions available at this location.'
                : tab === 'active'
                  ? 'No active missions. Check the Available tab for new contracts.'
                  : 'No mission history yet.'}
            </div>
          ) : (
            missions.map(mission => (
              <MissionCard
                key={mission.id}
                mission={mission}
                onAccept={tab === 'available' && activeCount < 5 ? handleAccept : undefined}
                onAbandon={tab === 'active' ? handleAbandon : undefined}
                compact={tab === 'completed'}
              />
            ))
          )}
        </div>

        {/* Summary */}
        {tab === 'active' && active.length > 0 && (
          <div className={styles.summary}>
            <span className={styles.summaryLabel}>Active Missions:</span>
            <span className={styles.summaryValue}>{activeCount} / 5</span>
          </div>
        )}
      </div>
    </Panel>
  )
}

export default MissionsView
