/**
 * useFactions Hook
 *
 * Fetches faction data and player reputation with SWR.
 * Provides display-formatted faction info with reputation tiers.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError, DisplayFaction } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface Faction {
  id: string
  name: string
  description: string
  type: 'great_power' | 'trading_company' | 'criminal' | 'pirate' | 'military' | 'religious' | 'mercenary' | 'local'
  headquarters?: string
  tradeModifier: number
  relationships: Record<string, number>
}

interface FactionReputation {
  factionId: string
  reputation: number
  lastInteraction: number
}

interface Location {
  id: string
  name: string
}

// ============================================================================
// FORMATTERS
// ============================================================================

/**
 * Get reputation tier from reputation value
 */
function getReputationTier(
  reputation: number
): 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied' {
  if (reputation <= -75) return 'hostile'
  if (reputation <= -25) return 'unfriendly'
  if (reputation < 25) return 'neutral'
  if (reputation < 75) return 'friendly'
  return 'allied'
}

/**
 * Get human-readable reputation label
 */
function getReputationLabel(reputation: number): string {
  const tier = getReputationTier(reputation)
  switch (tier) {
    case 'hostile':
      return 'Hostile'
    case 'unfriendly':
      return 'Unfriendly'
    case 'neutral':
      return 'Neutral'
    case 'friendly':
      return 'Friendly'
    case 'allied':
      return 'Allied'
  }
}

/**
 * Calculate price modifier based on reputation
 */
function getPriceModifier(reputation: number, isBuying: boolean): number {
  const tier = getReputationTier(reputation)
  let modifier = 1.0

  switch (tier) {
    case 'hostile':
      modifier = 1.5
      break
    case 'unfriendly':
      modifier = 1.25
      break
    case 'neutral':
      modifier = 1.0
      break
    case 'friendly':
      modifier = 0.9
      break
    case 'allied':
      modifier = 0.75
      break
  }

  // Invert for selling (higher rep = better sell prices)
  if (!isBuying) {
    modifier = 2 - modifier
  }

  return modifier
}

/**
 * Format modifier as percentage string
 */
function formatModifierPercent(modifier: number): string {
  const percent = Math.round((modifier - 1) * 100)
  if (percent === 0) return '±0%'
  return percent > 0 ? `+${percent}%` : `${percent}%`
}

/**
 * Transform faction to display format
 */
function toDisplayFaction(
  faction: Faction,
  reputation: number,
  locations: Record<string, Location>
): DisplayFaction {
  const priceModifier = getPriceModifier(reputation, true)

  return {
    id: faction.id,
    name: faction.name,
    description: faction.description,
    type: faction.type,
    headquarters: faction.headquarters,
    headquartersName: faction.headquarters
      ? locations[faction.headquarters]?.name ?? faction.headquarters
      : undefined,
    tradeModifier: faction.tradeModifier,
    tradeModifierPercent: formatModifierPercent(faction.tradeModifier),
    reputation,
    reputationTier: getReputationTier(reputation),
    reputationLabel: getReputationLabel(reputation),
    priceModifier,
    priceModifierPercent: formatModifierPercent(priceModifier),
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseFactionsOptions {
  /** Filter by faction type */
  type?: Faction['type']
  /** Sort order */
  sortBy?: 'name' | 'reputation' | 'type'
}

export interface UseFactionsResult {
  /** Display-formatted factions */
  factions: DisplayFaction[]
  /** Factions grouped by type */
  byType: Record<string, DisplayFaction[]>
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for faction data with reputation
 */
export function useFactions(options: UseFactionsOptions = {}): UseFactionsResult {
  const { type, sortBy = 'name' } = options
  const sessionId = useActiveSession()

  // Fetch faction and reputation state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null
    const [factions, playerRep, locations] = await Promise.all([
      api.queryState<Record<string, Faction>>(sessionId, 'factions'),
      api.queryState<FactionReputation[]>(sessionId, 'player.reputation'),
      api.queryState<Record<string, Location>>(sessionId, 'locations'),
    ])
    return { factions, playerRep, locations }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `factions-${sessionId}` : null,
    fetcher,
    {
      revalidateOnFocus: true,
    }
  )

  // Transform to display format
  const { factions, byType } = useMemo(() => {
    if (!data?.factions) {
      return { factions: [], byType: {} }
    }

    const { factions: factionData, playerRep, locations } = data

    // Build reputation lookup
    const repMap = new Map<string, number>()
    for (const rep of playerRep ?? []) {
      repMap.set(rep.factionId, rep.reputation)
    }

    // Transform factions
    let displayFactions = Object.values(factionData).map(f =>
      toDisplayFaction(f, repMap.get(f.id) ?? 0, locations)
    )

    // Filter by type if specified
    if (type) {
      displayFactions = displayFactions.filter(f => f.type === type)
    }

    // Sort
    switch (sortBy) {
      case 'reputation':
        displayFactions.sort((a, b) => b.reputation - a.reputation)
        break
      case 'type':
        displayFactions.sort((a, b) => a.type.localeCompare(b.type))
        break
      case 'name':
      default:
        displayFactions.sort((a, b) => a.name.localeCompare(b.name))
    }

    // Group by type
    const grouped: Record<string, DisplayFaction[]> = {}
    for (const faction of displayFactions) {
      if (!grouped[faction.type]) {
        grouped[faction.type] = []
      }
      grouped[faction.type].push(faction)
    }

    return { factions: displayFactions, byType: grouped }
  }, [data, type, sortBy])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    factions,
    byType,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for factions (for cache invalidation)
 */
export function getFactionsKey(sessionId: string | null): string | null {
  return sessionId ? `factions-${sessionId}` : null
}
