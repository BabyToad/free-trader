/**
 * useNews Hook
 *
 * Fetches news headlines and active effects with SWR.
 * Provides display-formatted news data for UI components.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError, DisplayNewsHeadline, DisplayNewsEffect } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface NewsState {
  headlines: NewsHeadline[]
  activeEffects: NewsEffect[]
  lastGenerated: number
}

interface NewsHeadline {
  id: string
  type: 'market' | 'faction' | 'discovery' | 'conflict' | 'political'
  title: string
  description: string
  publishedAt: number
  expiresAt: number
  locationId?: string
  factionId?: string
  commodityId?: string
  effects: NewsEffect[]
}

interface NewsEffect {
  type: 'price_modifier' | 'route_hazard' | 'faction_access' | 'demand_change'
  target: string
  value: number
  expiresAt: number
  routeId?: string
}

// ============================================================================
// FORMATTERS
// ============================================================================

/**
 * Format time difference as human-readable age
 */
function formatAge(publishedAt: number, currentTime: number): string {
  const hoursDiff = currentTime - publishedAt
  if (hoursDiff < 1) return 'Just now'
  if (hoursDiff < 24) return `${Math.floor(hoursDiff)}h ago`
  const days = Math.floor(hoursDiff / 24)
  if (days === 1) return '1 day ago'
  return `${days} days ago`
}

/**
 * Format effect for display
 */
function formatEffectDescription(effect: NewsEffect): string {
  switch (effect.type) {
    case 'price_modifier': {
      const percent = Math.round((effect.value - 1) * 100)
      const sign = percent >= 0 ? '+' : ''
      return `Price ${sign}${percent}%`
    }
    case 'route_hazard': {
      const percent = Math.round(effect.value * 100)
      return `Route hazard +${percent}%`
    }
    case 'faction_access':
      return 'Access restricted'
    case 'demand_change':
      return `Demand ${effect.value > 0 ? 'increased' : 'decreased'}`
    default:
      return 'Unknown effect'
  }
}

/**
 * Transform news headline to display format
 */
function toDisplayHeadline(
  headline: NewsHeadline,
  currentTime: number,
  activeEffectIds: Set<string>
): DisplayNewsHeadline {
  return {
    id: headline.id,
    type: headline.type,
    title: headline.title,
    description: headline.description,
    publishedAt: headline.publishedAt,
    expiresAt: headline.expiresAt,
    locationId: headline.locationId,
    factionId: headline.factionId,
    commodityId: headline.commodityId,
    ageFormatted: formatAge(headline.publishedAt, currentTime),
    isExpired: currentTime >= headline.expiresAt,
    hasActiveEffects: headline.effects.some(e =>
      activeEffectIds.has(`${e.type}-${e.target}`)
    ),
  }
}

/**
 * Transform effect to display format
 */
function toDisplayEffect(effect: NewsEffect): DisplayNewsEffect {
  return {
    type: effect.type,
    target: effect.target,
    value: effect.value,
    expiresAt: effect.expiresAt,
    description: formatEffectDescription(effect),
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseNewsOptions {
  /** Number of headlines to fetch (default: 10) */
  count?: number
  /** Whether to poll for updates */
  poll?: boolean
}

export interface UseNewsResult {
  /** Display-formatted headlines */
  headlines: DisplayNewsHeadline[]
  /** Display-formatted active effects */
  activeEffects: DisplayNewsEffect[]
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for news data
 */
export function useNews(options: UseNewsOptions = {}): UseNewsResult {
  const { count = 10, poll = false } = options
  const sessionId = useActiveSession()

  // Fetch news state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null
    const [newsState, timeState] = await Promise.all([
      api.queryState<NewsState>(sessionId, 'news'),
      api.queryState<number>(sessionId, 'time'),
    ])
    return { news: newsState, time: timeState }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `news-${sessionId}` : null,
    fetcher,
    {
      refreshInterval: poll ? 5000 : 0,
      revalidateOnFocus: true,
    }
  )

  // Transform to display format
  const { headlines, activeEffects } = useMemo(() => {
    if (!data?.news || !data.time) {
      return { headlines: [], activeEffects: [] }
    }

    const { news, time } = data

    // Build set of active effect IDs for quick lookup
    const activeEffectIds = new Set(
      (news.activeEffects || []).map(e => `${e.type}-${e.target}`)
    )

    // Sort headlines by published time (newest first) and limit
    const sortedHeadlines = [...(news.headlines || [])]
      .sort((a, b) => b.publishedAt - a.publishedAt)
      .slice(0, count)
      .map(h => toDisplayHeadline(h, time, activeEffectIds))

    // Transform active effects
    const displayEffects = (news.activeEffects || [])
      .filter(e => time < e.expiresAt)
      .map(toDisplayEffect)

    return { headlines: sortedHeadlines, activeEffects: displayEffects }
  }, [data, count])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    headlines,
    activeEffects,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for news (for cache invalidation)
 */
export function getNewsKey(sessionId: string | null): string | null {
  return sessionId ? `news-${sessionId}` : null
}
