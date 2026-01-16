/**
 * useMapData Hook
 *
 * Fetches map data (locations, routes, systems) for the star map.
 * Data is relatively static so no polling needed.
 */

import useSWR from 'swr'
import { useCallback } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { MapData, ApiError } from '../types'

// ============================================================================
// HOOK
// ============================================================================

export interface UseMapDataResult {
  /** Full map data */
  mapData: MapData | undefined
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for map data
 */
export function useMapData(): UseMapDataResult {
  const sessionId = useActiveSession()

  // SWR fetcher
  const fetcher = useCallback(async () => {
    if (!sessionId) return undefined
    return api.getMapData(sessionId)
  }, [sessionId])

  // SWR query - no polling, data is static
  const { data, error, isLoading, mutate } = useSWR<
    MapData | undefined,
    ApiError
  >(sessionId ? `map-${sessionId}` : null, fetcher, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    dedupingInterval: 60000, // Cache for 1 minute
  })

  // Manual refresh
  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    mapData: data,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for map data (for cache invalidation)
 */
export function getMapDataKey(sessionId: string | null): string | null {
  return sessionId ? `map-${sessionId}` : null
}
