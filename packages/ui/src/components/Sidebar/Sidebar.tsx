import { ReactNode } from 'react'
import { Icon, IconName } from '../Icon'
import styles from './Sidebar.module.css'

export type ViewId = 'market' | 'map' | 'ship' | 'crew' | 'missions' | 'factions' | 'news' | 'banking'

interface NavItem {
  id: ViewId
  label: string
  icon: IconName
  shortcut?: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'market', label: 'Market', icon: 'trade', shortcut: 'M' },
  { id: 'map', label: 'Star Map', icon: 'travel', shortcut: 'N' },
  { id: 'ship', label: 'Ship', icon: 'ship', shortcut: 'S' },
  { id: 'crew', label: 'Crew', icon: 'crew', shortcut: 'C' },
  { id: 'missions', label: 'Missions', icon: 'missions', shortcut: 'I' },
  { id: 'factions', label: 'Factions', icon: 'factions', shortcut: 'F' },
  { id: 'news', label: 'News', icon: 'news', shortcut: 'W' },
  { id: 'banking', label: 'Banking', icon: 'credits', shortcut: 'B' }
]

interface SidebarProps {
  /** Currently active view */
  activeView: ViewId
  /** View change handler */
  onViewChange: (view: ViewId) => void
  /** Quick stats to display */
  children?: ReactNode
}

/**
 * Sidebar Component
 * Left navigation panel with view switching and quick stats
 */
export function Sidebar({
  activeView,
  onViewChange,
  children
}: SidebarProps) {
  return (
    <aside className={styles.sidebar}>
      {/* Navigation */}
      <nav className={styles.nav}>
        {NAV_ITEMS.map(item => (
          <button
            key={item.id}
            className={`${styles.navItem} ${activeView === item.id ? styles.active : ''}`}
            onClick={() => onViewChange(item.id)}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
          >
            <Icon name={item.icon} size="md" />
            <span className={styles.navLabel}>{item.label}</span>
            {item.shortcut && (
              <span className={styles.shortcut}>{item.shortcut}</span>
            )}
          </button>
        ))}
      </nav>

      {/* Quick Stats */}
      {children && (
        <div className={styles.stats}>
          {children}
        </div>
      )}
    </aside>
  )
}

/**
 * QuickStat Component
 * For displaying key metrics in the sidebar
 */
interface QuickStatProps {
  icon: IconName
  label: string
  value: string | number
  subValue?: string
  color?: 'default' | 'profit' | 'loss' | 'warning'
}

export function QuickStat({
  icon,
  label,
  value,
  subValue,
  color = 'default'
}: QuickStatProps) {
  return (
    <div className={styles.quickStat}>
      <div className={styles.statHeader}>
        <Icon name={icon} size="sm" />
        <span className={styles.statLabel}>{label}</span>
      </div>
      <div className={`${styles.statValue} ${color !== 'default' ? styles[color] : ''}`}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </div>
      {subValue && (
        <div className={styles.statSub}>{subValue}</div>
      )}
    </div>
  )
}

export default Sidebar
