import { ReactNode } from 'react'
import styles from './Panel.module.css'

export type PanelLevel = 'major' | 'panel' | 'group' | 'item'

interface PanelProps {
  /** Panel title displayed in header bar */
  title?: string
  /** Panel content */
  children: ReactNode
  /** Border hierarchy level (major = outermost, item = innermost) */
  level?: PanelLevel
  /** Additional CSS class */
  className?: string
  /** Whether the content area should scroll */
  scrollable?: boolean
  /** Optional corner ornaments for major panels */
  ornate?: boolean
}

/**
 * Panel Component
 * Based on Chinese apothecary cabinet model - nested containers with clear boundaries.
 * Implements 4-level border hierarchy from AESTHETIC_VISION.md
 */
export function Panel({
  title,
  children,
  level = 'panel',
  className = '',
  scrollable = false,
  ornate = false
}: PanelProps) {
  const panelClasses = [
    styles.panel,
    styles[level],
    scrollable && styles.scrollable,
    ornate && styles.ornate,
    className
  ].filter(Boolean).join(' ')

  return (
    <div className={panelClasses}>
      {ornate && level === 'major' && (
        <>
          <div className={`${styles.corner} ${styles.cornerTL}`} />
          <div className={`${styles.corner} ${styles.cornerTR}`} />
          <div className={`${styles.corner} ${styles.cornerBL}`} />
          <div className={`${styles.corner} ${styles.cornerBR}`} />
        </>
      )}
      {title && (
        <div className={styles.header}>
          <h3 className={styles.title}>{title}</h3>
        </div>
      )}
      <div className={styles.content}>
        {children}
      </div>
    </div>
  )
}

export default Panel
