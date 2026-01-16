import { ReactNode, useState, useEffect, useCallback } from 'react'
import { Header } from '../Header'
import { Sidebar, QuickStat, ViewId } from '../Sidebar'
import { ContextPanel, GameLog } from '../ContextPanel'
import { Footer } from '../Footer'
import styles from './Layout.module.css'

type GameSpeed = 0 | 1 | 2 | 3

interface GameStatus {
  time: string
  speed: GameSpeed
  credits: number
  ship?: {
    name: string
    location: string
    inTransit: boolean
    fuel: number
    maxFuel: number
    cargo: number
    maxCargo: number
  }
}

interface LogEntry {
  id: string
  time: string
  message: string
  type?: 'info' | 'success' | 'warning' | 'error'
}

interface LayoutProps {
  /** Main content for the current view */
  children: ReactNode
  /** Game status for header */
  status?: GameStatus
  /** Log entries */
  log?: LogEntry[]
  /** Alert count */
  alerts?: number
  /** Pending events count */
  pendingEvents?: number
  /** Command handler */
  onCommand?: (command: string) => void
  /** Speed change handler */
  onSpeedChange?: (speed: GameSpeed) => void
  /** Loading state */
  loading?: boolean
  /** Active view */
  activeView?: ViewId
  /** View change handler */
  onViewChange?: (view: ViewId) => void
  /** Context panel content */
  contextContent?: ReactNode
  /** Context panel title */
  contextTitle?: string
  /** Handler for news headline clicks */
  onNewsClick?: (headlineId: string) => void
}

/**
 * Layout Component
 * Main application layout with header, sidebar, content, context panel, and footer
 */
export function Layout({
  children,
  status,
  log = [],
  alerts = 0,
  pendingEvents = 0,
  onCommand,
  onSpeedChange,
  loading = false,
  activeView = 'market',
  onViewChange,
  contextContent,
  contextTitle = 'Details',
  onNewsClick
}: LayoutProps) {
  const [currentView, setCurrentView] = useState<ViewId>(activeView)

  const handleViewChange = useCallback((view: ViewId) => {
    setCurrentView(view)
    onViewChange?.(view)
  }, [onViewChange])

  // Keyboard shortcuts for view switching and game controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      // Space bar for pause/play
      if (e.key === ' ' && onSpeedChange && status) {
        e.preventDefault() // Prevent page scroll
        const newSpeed = status.speed === 0 ? 1 : 0
        onSpeedChange(newSpeed as GameSpeed)
        return
      }

      switch (e.key.toUpperCase()) {
        case 'M':
          handleViewChange('market')
          break
        case 'N':
          handleViewChange('map')
          break
        case 'S':
          handleViewChange('ship')
          break
        case 'C':
          handleViewChange('crew')
          break
        case 'I':
          handleViewChange('missions')
          break
        case 'F':
          handleViewChange('factions')
          break
        case 'W':
          handleViewChange('news')
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleViewChange, onSpeedChange, status])

  return (
    <div className={styles.layout}>
      {/* Header */}
      <Header
        time={status?.time}
        speed={status?.speed}
        onSpeedChange={onSpeedChange}
        credits={status?.credits ?? 0}
        shipName={status?.ship?.name}
        location={status?.ship?.location}
        inTransit={status?.ship?.inTransit}
        alerts={alerts}
        pendingEvents={pendingEvents}
        onNewsClick={onNewsClick}
        onViewNews={() => handleViewChange('news')}
      />

      {/* Main Content Area */}
      <div className={styles.main}>
        {/* Sidebar */}
        <Sidebar
          activeView={currentView}
          onViewChange={handleViewChange}
        >
          {status?.ship && (
            <>
              <QuickStat
                icon="fuel"
                label="Fuel"
                value={`${status.ship.fuel}/${status.ship.maxFuel}`}
                color={status.ship.fuel < status.ship.maxFuel * 0.25 ? 'warning' : 'default'}
              />
              <QuickStat
                icon="cargo"
                label="Cargo"
                value={`${status.ship.cargo}/${status.ship.maxCargo}`}
              />
            </>
          )}
        </Sidebar>

        {/* Primary Viewport */}
        <main className={styles.content}>
          {children}
        </main>

        {/* Context Panel */}
        <ContextPanel title={contextTitle}>
          {contextContent}
          <GameLog entries={log} />
        </ContextPanel>
      </div>

      {/* Footer */}
      <Footer
        onCommand={onCommand}
        loading={loading}
        placeholder="buy grain 10, sell spices, travel lazuna..."
      />
    </div>
  )
}

export default Layout
