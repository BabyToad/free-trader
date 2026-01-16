/**
 * useLog Hook
 *
 * Fetches game log entries with formatted display times.
 * Auto-refreshes after command execution.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { LogEntry, DisplayLogEntry, ApiError } from '../types'

// ============================================================================
// TYPES
// ============================================================================

export interface UseLogOptions {
  /** Number of entries to fetch (default: 20) */
  count?: number
  /** Whether to auto-fetch (default: true) */
  enabled?: boolean
}

export interface UseLogResult {
  /** Raw log entries */
  entries: LogEntry[]
  /** Display-ready log entries */
  display: DisplayLogEntry[]
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

// ============================================================================
// HELPERS
// ============================================================================

/**
 * Map log entry type to display type
 */
function mapLogType(
  type: string
): 'info' | 'success' | 'warning' | 'error' {
  switch (type) {
    case 'trade':
      return 'success'
    case 'event':
      return 'warning'
    case 'system':
      return 'info'
    case 'travel':
      return 'info'
    case 'crew':
      return 'info'
    case 'finance':
      return 'success'
    default:
      return 'info'
  }
}

/**
 * Format game time to display string
 * Game time is hours since epoch (year 3200)
 */
function formatGameTime(hours: number): string {
  const hoursPerDay = 24
  const daysPerMonth = 30
  const hoursPerMonth = hoursPerDay * daysPerMonth

  const dayHours = hours % hoursPerMonth
  const day = 1 + Math.floor(dayHours / hoursPerDay)
  const hour = dayHours % hoursPerDay

  return `Day ${day}, ${hour.toString().padStart(2, '0')}:00`
}

/**
 * Transform log entry to display format
 */
function toDisplayEntry(entry: LogEntry, index: number): DisplayLogEntry {
  return {
    id: `${entry.time}-${index}`,
    time: formatGameTime(entry.time),
    message: entry.message,
    type: mapLogType(entry.type),
    rawTime: entry.time,
  }
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for game log
 */
export function useLog(options: UseLogOptions = {}): UseLogResult {
  const { count = 20, enabled = true } = options
  const sessionId = useActiveSession()

  // SWR key
  const key = sessionId && enabled ? `log-${sessionId}-${count}` : null

  // SWR fetcher
  const fetcher = useCallback(async () => {
    if (!sessionId) return []
    return api.getLog(sessionId, count)
  }, [sessionId, count])

  // SWR query
  const { data, error, isLoading, mutate } = useSWR<LogEntry[], ApiError>(
    key,
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 2000,
    }
  )

  // Transform to display format
  const display = useMemo(() => {
    if (!data) return []
    return data.map(toDisplayEntry)
  }, [data])

  // Manual refresh
  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    entries: data ?? [],
    display,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for log (for cache invalidation)
 */
export function getLogKey(sessionId: string | null, count: number = 20): string | null {
  return sessionId ? `log-${sessionId}-${count}` : null
}
