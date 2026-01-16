import { ReactNode } from 'react'
import { Panel } from '../Panel'
import styles from './ContextPanel.module.css'

interface ContextPanelProps {
  /** Panel title */
  title?: string
  /** Panel content */
  children?: ReactNode
}

/**
 * ContextPanel Component
 * Right side panel for details, actions, and contextual information
 */
export function ContextPanel({ title, children }: ContextPanelProps) {
  return (
    <aside className={styles.contextPanel}>
      {title && (
        <div className={styles.header}>
          <h2 className={styles.title}>{title}</h2>
        </div>
      )}
      <div className={styles.content}>
        {children}
      </div>
    </aside>
  )
}

/**
 * LogEntry type for game log
 */
interface LogEntry {
  id: string
  time: string
  message: string
  type?: 'info' | 'success' | 'warning' | 'error'
}

interface GameLogProps {
  entries: LogEntry[]
  maxEntries?: number
}

/**
 * GameLog Component
 * Scrolling log of recent game events
 */
export function GameLog({ entries, maxEntries = 50 }: GameLogProps) {
  const displayEntries = entries.slice(-maxEntries)

  return (
    <Panel title="Log" level="panel" scrollable>
      <div className={styles.log}>
        {displayEntries.length === 0 ? (
          <div className={styles.emptyLog}>No events yet</div>
        ) : (
          displayEntries.map(entry => (
            <div
              key={entry.id}
              className={`${styles.logEntry} ${entry.type ? styles[entry.type] : ''}`}
            >
              <span className={styles.logTime}>{entry.time}</span>
              <span className={styles.logMessage}>{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </Panel>
  )
}

/**
 * ActionGroup Component
 * Group of related action buttons
 */
interface ActionGroupProps {
  title?: string
  children: ReactNode
}

export function ActionGroup({ title, children }: ActionGroupProps) {
  return (
    <div className={styles.actionGroup}>
      {title && <h4 className={styles.actionGroupTitle}>{title}</h4>}
      <div className={styles.actionGroupButtons}>
        {children}
      </div>
    </div>
  )
}

export default ContextPanel
