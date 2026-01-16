/**
 * Game Context
 *
 * Provides active session state and session management to the entire app.
 * Persists active session ID to localStorage for reload continuity.
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react'
import type { SessionMetadata, ApiError } from '../api/types'
import * as api from '../api/client'

// ============================================================================
// TYPES
// ============================================================================

interface GameContextValue {
  // Session state
  activeSessionId: string | null
  sessions: SessionMetadata[]
  isLoading: boolean
  error: ApiError | undefined

  // Session actions
  loadSession: (sessionId: string) => Promise<void>
  createSession: (name?: string, seed?: number) => Promise<string>
  deleteSession: (sessionId: string) => Promise<void>
  refreshSessions: () => Promise<void>
  clearActiveSession: () => void

  // Server state
  isServerOnline: boolean
}

// ============================================================================
// CONSTANTS
// ============================================================================

const STORAGE_KEY = 'free-trader-active-session'

// ============================================================================
// CONTEXT
// ============================================================================

const GameContext = createContext<GameContextValue | null>(null)

// ============================================================================
// PROVIDER
// ============================================================================

interface GameProviderProps {
  children: ReactNode
}

export function GameProvider({ children }: GameProviderProps) {
  // State
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    // Restore from localStorage on mount
    if (typeof window !== 'undefined') {
      return localStorage.getItem(STORAGE_KEY)
    }
    return null
  })
  const [sessions, setSessions] = useState<SessionMetadata[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<ApiError | undefined>()
  const [isServerOnline, setIsServerOnline] = useState(false)

  // Persist active session to localStorage
  useEffect(() => {
    if (activeSessionId) {
      localStorage.setItem(STORAGE_KEY, activeSessionId)
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  }, [activeSessionId])

  // Check server health and load sessions on mount
  useEffect(() => {
    let mounted = true

    async function initialize() {
      setIsLoading(true)
      setError(undefined)

      try {
        // Check server health
        const online = await api.checkHealth()
        if (!mounted) return

        setIsServerOnline(online)

        if (!online) {
          setError({
            type: 'network',
            message: 'Game server is not running. Start it with: pnpm --filter @free-trader/api start',
          })
          setIsLoading(false)
          return
        }

        // Load sessions
        const sessionList = await api.listSessions()
        if (!mounted) return

        setSessions(sessionList)

        // Validate active session still exists
        if (activeSessionId) {
          const exists = sessionList.some((s) => s.id === activeSessionId)
          if (!exists) {
            setActiveSessionId(null)
          }
        }
      } catch (err) {
        if (!mounted) return
        setError(err as ApiError)
        setIsServerOnline(false)
      } finally {
        if (mounted) {
          setIsLoading(false)
        }
      }
    }

    initialize()

    return () => {
      mounted = false
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Actions
  const refreshSessions = useCallback(async () => {
    try {
      const sessionList = await api.listSessions()
      setSessions(sessionList)
      setError(undefined)
    } catch (err) {
      setError(err as ApiError)
    }
  }, [])

  const loadSession = useCallback(async (sessionId: string) => {
    setIsLoading(true)
    setError(undefined)

    try {
      await api.loadSession(sessionId)
      setActiveSessionId(sessionId)
    } catch (err) {
      setError(err as ApiError)
      throw err
    } finally {
      setIsLoading(false)
    }
  }, [])

  const createSession = useCallback(
    async (name?: string, seed?: number): Promise<string> => {
      setIsLoading(true)
      setError(undefined)

      try {
        const response = await api.createSession({ name, seed })
        const { sessionId } = response

        // Refresh session list
        await refreshSessions()

        // Auto-activate new session
        setActiveSessionId(sessionId)

        return sessionId
      } catch (err) {
        setError(err as ApiError)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    [refreshSessions]
  )

  const deleteSession = useCallback(
    async (sessionId: string) => {
      setIsLoading(true)
      setError(undefined)

      try {
        await api.deleteSession(sessionId)

        // Clear active if deleting current session
        if (activeSessionId === sessionId) {
          setActiveSessionId(null)
        }

        // Refresh session list
        await refreshSessions()
      } catch (err) {
        setError(err as ApiError)
        throw err
      } finally {
        setIsLoading(false)
      }
    },
    [activeSessionId, refreshSessions]
  )

  const clearActiveSession = useCallback(() => {
    setActiveSessionId(null)
  }, [])

  // Memoized value
  const value = useMemo<GameContextValue>(
    () => ({
      activeSessionId,
      sessions,
      isLoading,
      error,
      isServerOnline,
      loadSession,
      createSession,
      deleteSession,
      refreshSessions,
      clearActiveSession,
    }),
    [
      activeSessionId,
      sessions,
      isLoading,
      error,
      isServerOnline,
      loadSession,
      createSession,
      deleteSession,
      refreshSessions,
      clearActiveSession,
    ]
  )

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Access game context - must be used within GameProvider
 */
export function useGameContext(): GameContextValue {
  const context = useContext(GameContext)
  if (!context) {
    throw new Error('useGameContext must be used within a GameProvider')
  }
  return context
}

/**
 * Get active session ID - convenience hook
 */
export function useActiveSession(): string | null {
  const { activeSessionId } = useGameContext()
  return activeSessionId
}
