/**
 * useCommand Hook
 *
 * Executes game commands and invalidates relevant caches.
 * Provides command history and execution state.
 */

import { useState, useCallback } from 'react'
import { useSWRConfig } from 'swr'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ExecuteCommandResult, ApiError } from '../types'
import { getStatusKey } from './useGameStatus'
import { getMarketKey } from './useMarket'
import { getRoutesKey } from './useRoutes'

// ============================================================================
// TYPES
// ============================================================================

export interface UseCommandResult {
  /** Execute a command string */
  execute: (command: string) => Promise<ExecuteCommandResult>
  /** Current execution state */
  isExecuting: boolean
  /** Last error */
  error: ApiError | undefined
  /** Last result */
  lastResult: ExecuteCommandResult | undefined
  /** Command history (most recent first) */
  history: string[]
  /** Clear error state */
  clearError: () => void
}

// ============================================================================
// CACHE INVALIDATION MAPPING
// ============================================================================

/**
 * Determine which caches to invalidate based on command type
 * Note: Log invalidation is handled separately via regex matching
 */
function getInvalidationKeys(
  command: string,
  sessionId: string
): string[] {
  const keys: string[] = []

  // Always refresh status after any command
  const statusKey = getStatusKey(sessionId)
  if (statusKey) keys.push(statusKey)

  // Log is invalidated via regex in execute() to catch all count variants

  const cmd = command.toLowerCase().trim()

  // Trade commands affect market and status
  if (cmd.startsWith('buy') || cmd.startsWith('sell')) {
    const marketKey = getMarketKey(sessionId)
    if (marketKey) keys.push(marketKey)
  }

  // Travel commands affect routes
  if (cmd.startsWith('travel') || cmd === 'dock' || cmd === 'undock') {
    const routesKey = getRoutesKey(sessionId)
    if (routesKey) keys.push(routesKey)
    const marketKey = getMarketKey(sessionId)
    if (marketKey) keys.push(marketKey)
  }

  // Refuel affects routes (can afford)
  if (cmd.startsWith('refuel')) {
    const routesKey = getRoutesKey(sessionId)
    if (routesKey) keys.push(routesKey)
  }

  // Ship purchase affects everything
  if (cmd.startsWith('buy_ship')) {
    const marketKey = getMarketKey(sessionId)
    if (marketKey) keys.push(marketKey)
    const routesKey = getRoutesKey(sessionId)
    if (routesKey) keys.push(routesKey)
  }

  return keys
}

// ============================================================================
// HOOK
// ============================================================================

/** Maximum history entries to keep */
const MAX_HISTORY = 50

/**
 * Hook for executing game commands
 */
export function useCommand(): UseCommandResult {
  const sessionId = useActiveSession()
  const { mutate } = useSWRConfig()

  const [isExecuting, setIsExecuting] = useState(false)
  const [error, setError] = useState<ApiError | undefined>()
  const [lastResult, setLastResult] = useState<ExecuteCommandResult | undefined>()
  const [history, setHistory] = useState<string[]>([])

  const execute = useCallback(
    async (command: string): Promise<ExecuteCommandResult> => {
      if (!sessionId) {
        const err: ApiError = {
          type: 'validation',
          message: 'No active session',
        }
        setError(err)
        throw err
      }

      const trimmedCommand = command.trim()
      if (!trimmedCommand) {
        const err: ApiError = {
          type: 'validation',
          message: 'Command cannot be empty',
        }
        setError(err)
        throw err
      }

      setIsExecuting(true)
      setError(undefined)

      try {
        const result = await api.executeCommand(sessionId, trimmedCommand)

        setLastResult(result)

        // Add to history (avoid duplicates at top)
        setHistory((prev) => {
          const filtered = prev.filter((h) => h !== trimmedCommand)
          return [trimmedCommand, ...filtered].slice(0, MAX_HISTORY)
        })

        // Invalidate relevant caches
        const keysToInvalidate = getInvalidationKeys(trimmedCommand, sessionId)
        await Promise.all(keysToInvalidate.map((key) => mutate(key)))

        // Invalidate all log keys for this session (matches any count value)
        const logKeyPrefix = `log-${sessionId}-`
        await mutate(
          (key) => typeof key === 'string' && key.startsWith(logKeyPrefix),
          undefined,
          { revalidate: true }
        )

        // Handle command failure (API returned success=false)
        if (!result.success) {
          const err: ApiError = {
            type: 'validation',
            message: result.message || result.error || 'Command failed',
          }
          setError(err)
        }

        return result
      } catch (err) {
        const apiError = err as ApiError
        setError(apiError)
        throw err
      } finally {
        setIsExecuting(false)
      }
    },
    [sessionId, mutate]
  )

  const clearError = useCallback(() => {
    setError(undefined)
  }, [])

  return {
    execute,
    isExecuting,
    error,
    lastResult,
    history,
    clearError,
  }
}

// ============================================================================
// COMMAND BUILDERS
// ============================================================================

/**
 * Helper functions to build type-safe command strings
 */
export const commands = {
  buy: (commodity: string, quantity: number) => `buy ${commodity} ${quantity}`,
  sell: (commodity: string, quantity: number) => `sell ${commodity} ${quantity}`,
  travel: (destination: string) => `travel ${destination}`,
  dock: () => 'dock',
  undock: () => 'undock',
  refuel: (amount: number) => `refuel ${amount}`,
  repair: () => 'repair',
  hire: (role: string, name?: string) =>
    name ? `hire ${role} ${name}` : `hire ${role}`,
  fire: (crewId: string) => `fire ${crewId}`,
  buyShip: (classId: string, name: string) => `buy_ship ${classId} ${name}`,
  wait: (hours: number) => `wait ${hours}`,
  pause: () => 'pause',
  resume: () => 'resume',
  setSpeed: (speed: 0 | 1 | 2 | 3) => `set_speed ${speed}`,
  // Upgrade commands
  listUpgrades: () => 'list_upgrades',
  installUpgrade: (upgradeId: string) => `install_upgrade ${upgradeId}`,
  removeUpgrade: (upgradeId: string) => `remove_upgrade ${upgradeId}`,
  shipUpgrades: () => 'ship_upgrades',
} as const
