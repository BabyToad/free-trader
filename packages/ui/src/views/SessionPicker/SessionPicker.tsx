/**
 * SessionPicker View
 *
 * Displayed when no session is active. Allows creating new games
 * or loading existing sessions.
 */

import { useState } from 'react'
import { Panel } from '../../components/Panel'
import { Button } from '../../components/Button'
import { Table, TableHead, TableBody, TableRow, TableHeaderCell, TableCell } from '../../components/Table'
import { Icon } from '../../components/Icon'
import { useGameContext } from '../../context/GameContext'
import styles from './SessionPicker.module.css'

export function SessionPicker() {
  const {
    sessions,
    isLoading,
    error,
    isServerOnline,
    createSession,
    loadSession,
    deleteSession,
    refreshSessions,
  } = useGameContext()

  const [newGameName, setNewGameName] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [isDeleting, setIsDeleting] = useState<string | null>(null)

  const handleCreateGame = async () => {
    setIsCreating(true)
    try {
      await createSession(newGameName || undefined)
      setNewGameName('')
    } catch {
      // Error handled by context
    } finally {
      setIsCreating(false)
    }
  }

  const handleLoadSession = async (sessionId: string) => {
    try {
      await loadSession(sessionId)
    } catch {
      // Error handled by context
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Delete this save? This cannot be undone.')) return
    setIsDeleting(sessionId)
    try {
      await deleteSession(sessionId)
    } catch {
      // Error handled by context
    } finally {
      setIsDeleting(null)
    }
  }

  // Server offline state
  if (!isServerOnline && !isLoading) {
    return (
      <div className={styles.container}>
        <Panel title="Connection Error" level="major" ornate>
          <div className={styles.errorState}>
            <Icon name="warning" size="lg" />
            <h2>Game Server Offline</h2>
            <p>
              Unable to connect to the Free Trader game server.
            </p>
            <code>pnpm --filter @free-trader/api start</code>
            <Button onClick={() => refreshSessions()}>
              Retry Connection
            </Button>
          </div>
        </Panel>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Free Trader</h1>
        <p className={styles.subtitle}>A Trading Game in the Golden Triangle</p>
      </div>

      {/* New Game Panel */}
      <Panel title="New Game" level="major" ornate>
        <div className={styles.newGame}>
          <input
            type="text"
            className={styles.input}
            placeholder="Enter ship name (optional)"
            value={newGameName}
            onChange={(e) => setNewGameName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateGame()}
            disabled={isCreating}
          />
          <Button
            onClick={handleCreateGame}
            disabled={isCreating || isLoading}
          >
            {isCreating ? 'Creating...' : 'Start New Game'}
          </Button>
        </div>
        <p className={styles.hint}>
          Begin with 10,000 CGC. Purchase a ship and start trading.
        </p>
      </Panel>

      {/* Saved Games Panel */}
      {sessions.length > 0 && (
        <Panel title="Continue Game" level="major" ornate>
          <Table>
            <TableHead>
              <TableRow hoverable={false}>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell align="right">Credits</TableHeaderCell>
                <TableHeaderCell align="right">Game Time</TableHeaderCell>
                <TableHeaderCell align="right">Last Played</TableHeaderCell>
                <TableHeaderCell align="center">Actions</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sessions.map((session) => (
                <TableRow key={session.id}>
                  <TableCell>
                    <span className={styles.sessionName}>
                      <Icon name="ship" size="sm" />
                      {session.name}
                    </span>
                  </TableCell>
                  <TableCell numeric>
                    {session.credits.toLocaleString()} CGC
                  </TableCell>
                  <TableCell numeric>
                    {formatGameTime(session.gameTime)}
                  </TableCell>
                  <TableCell numeric>
                    {formatDate(session.lastAccessedAt)}
                  </TableCell>
                  <TableCell align="center">
                    <div className={styles.actions}>
                      <Button
                        size="sm"
                        onClick={() => handleLoadSession(session.id)}
                        disabled={isLoading}
                      >
                        Load
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleDeleteSession(session.id)}
                        disabled={isDeleting === session.id}
                      >
                        {isDeleting === session.id ? '...' : 'Delete'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Panel>
      )}

      {/* Error display */}
      {error && (
        <div className={styles.error}>
          <Icon name="warning" size="sm" />
          {error.message}
        </div>
      )}

      {/* Loading indicator */}
      {isLoading && (
        <div className={styles.loading}>
          Loading...
        </div>
      )}
    </div>
  )
}

// ============================================================================
// HELPERS
// ============================================================================

function formatGameTime(hours: number): string {
  const days = Math.floor(hours / 24)
  if (days === 0) return `${hours}h`
  return `Day ${days + 1}`
}

function formatDate(isoString: string): string {
  const date = new Date(isoString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMins / 60)
  const diffDays = Math.floor(diffHours / 24)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins}m ago`
  if (diffHours < 24) return `${diffHours}h ago`
  if (diffDays < 7) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

export default SessionPicker
