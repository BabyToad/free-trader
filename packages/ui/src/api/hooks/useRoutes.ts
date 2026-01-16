/**
 * useRoutes Hook
 *
 * Fetches available travel routes from current location.
 * Provides display-ready route data with hazard labels.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { RouteInfo, RouteDisplay, ApiError } from '../types'

// ============================================================================
// TYPES
// ============================================================================

export interface UseRoutesOptions {
  /** Whether to auto-fetch (default: true) */
  enabled?: boolean
}

export interface UseRoutesResult {
  /** Raw route data */
  routes: RouteInfo[]
  /** Display-ready routes */
  display: RouteDisplay[]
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
 * Convert hazard level to display label
 */
function getHazardLabel(level: number): 'safe' | 'low' | 'moderate' | 'dangerous' {
  if (level < 0.1) return 'safe'
  if (level < 0.3) return 'low'
  if (level < 0.6) return 'moderate'
  return 'dangerous'
}

/**
 * Format hours to readable duration
 */
function formatDuration(hours: number): string {
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  const remainingHours = hours % 24
  if (remainingHours === 0) return `${days}d`
  return `${days}d ${remainingHours}h`
}

/**
 * Transform API routes to display format
 */
function toRouteDisplay(route: RouteInfo): RouteDisplay {
  return {
    destinationId: route.destinationId,
    destinationName: route.destinationName,
    description: route.description,
    hours: route.hours,
    fuelCost: route.fuelCost,
    hazardLevel: route.hazardLevel,
    canAfford: route.canAffordFuel,
    hazardLabel: getHazardLabel(route.hazardLevel),
  }
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for travel routes
 */
export function useRoutes(options: UseRoutesOptions = {}): UseRoutesResult {
  const { enabled = true } = options
  const sessionId = useActiveSession()

  // SWR key
  const key = sessionId && enabled ? `routes-${sessionId}` : null

  // SWR fetcher
  const fetcher = useCallback(async () => {
    if (!sessionId) return []
    return api.getRoutes(sessionId)
  }, [sessionId])

  // SWR query
  const { data, error, isLoading, mutate } = useSWR<RouteInfo[], ApiError>(
    key,
    fetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  )

  // Transform to display format
  const display = useMemo(() => {
    if (!data) return []
    return data.map(toRouteDisplay).sort((a, b) => {
      // Sort by travel time
      return a.hours - b.hours
    })
  }, [data])

  // Manual refresh
  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    routes: data ?? [],
    display,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for routes (for cache invalidation)
 */
export function getRoutesKey(sessionId: string | null): string | null {
  return sessionId ? `routes-${sessionId}` : null
}

// Re-export duration formatter for use in components
export { formatDuration }
