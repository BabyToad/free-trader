/**
 * useMarket Hook
 *
 * Fetches market prices at current or specified location.
 * Transforms data to display-ready format with supply indicators.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { MarketInfo, MarketItem, ApiError } from '../types'

// ============================================================================
// TYPES
// ============================================================================

export interface UseMarketOptions {
  /** Specific location to query (default: current location) */
  locationId?: string
  /** Whether to auto-fetch (default: true) */
  enabled?: boolean
}

export interface UseMarketResult {
  /** Raw market data */
  market: MarketInfo | undefined
  /** Display-ready market items */
  items: MarketItem[]
  /** Location name */
  locationName: string | undefined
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
 * Estimate supply level from price variance
 * This is a heuristic - the real supply data comes from the server
 */
function estimateSupplyLevel(
  price: number,
  basePrice: number = price
): 'rare' | 'low' | 'medium' | 'high' {
  const ratio = price / basePrice
  if (ratio > 1.5) return 'rare'
  if (ratio > 1.2) return 'low'
  if (ratio < 0.8) return 'high'
  return 'medium'
}

/**
 * Transform API market data to display-ready items
 */
function toMarketItems(market: MarketInfo): MarketItem[] {
  return Object.values(market.prices)
    .map((item) => ({
      commodityId: item.commodityId,
      name: item.name,
      price: item.price,
      supply: estimateSupplyLevel(item.price),
      illegal: item.illegal,
      inCargo: item.inCargo ?? 0,
    }))
    .sort((a, b) => {
      // Sort: illegal last, then by name
      if (a.illegal !== b.illegal) return a.illegal ? 1 : -1
      return a.name.localeCompare(b.name)
    })
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook for market data
 */
export function useMarket(options: UseMarketOptions = {}): UseMarketResult {
  const { locationId, enabled = true } = options
  const sessionId = useActiveSession()

  // SWR key
  const key = sessionId && enabled
    ? `market-${sessionId}-${locationId ?? 'current'}`
    : null

  // SWR fetcher
  const fetcher = useCallback(async () => {
    if (!sessionId) return undefined
    return api.getMarket(sessionId, locationId)
  }, [sessionId, locationId])

  // SWR query
  const { data, error, isLoading, mutate } = useSWR<
    MarketInfo | undefined,
    ApiError
  >(key, fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  })

  // Transform to display items
  const items = useMemo(() => {
    if (!data) return []
    return toMarketItems(data)
  }, [data])

  // Manual refresh
  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    market: data,
    items,
    locationName: data?.locationName,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for market (for cache invalidation)
 */
export function getMarketKey(
  sessionId: string | null,
  locationId?: string
): string | null {
  return sessionId ? `market-${sessionId}-${locationId ?? 'current'}` : null
}
