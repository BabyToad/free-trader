/**
 * useContraband Hook
 *
 * Tracks contraband status for smuggling UI warnings.
 * Calculates inspection risk, potential fines, and displays warnings.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError, ContrabandStatus } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface Commodity {
  id: string
  name: string
  illegal: boolean
}

interface CargoItem {
  commodityId: string
  quantity: number
}

interface Ship {
  locationId: string
  cargo: {
    items: CargoItem[]
  }
}

interface Location {
  id: string
  name: string
  lawLevel: number
  dominantFaction?: string
}

interface Faction {
  id: string
  name: string
}

// ============================================================================
// FORMATTERS
// ============================================================================

/**
 * Get law level label
 */
function getLawLevelLabel(
  level: number
): 'lawless' | 'low' | 'medium' | 'high' | 'strict' {
  if (level <= 1) return 'lawless'
  if (level === 2) return 'low'
  if (level === 3) return 'medium'
  if (level === 4) return 'high'
  return 'strict'
}

/**
 * Calculate inspection risk percentage
 */
function calculateInspectionRisk(
  lawLevel: number,
  hasContraband: boolean
): number {
  if (lawLevel < 2) return 0
  if (hasContraband) {
    // 40% base for contraband at law level 2+
    return lawLevel >= 2 ? 0.4 : 0
  }
  // 15% for standard inspection at law level 3+
  return lawLevel >= 3 ? 0.15 : 0
}

/**
 * Get risk label
 */
function getInspectionRiskLabel(
  risk: number
): 'none' | 'low' | 'medium' | 'high' {
  if (risk === 0) return 'none'
  if (risk < 0.2) return 'low'
  if (risk < 0.35) return 'medium'
  return 'high'
}

/**
 * Calculate potential fine
 */
function calculatePotentialFine(lawLevel: number): number {
  return 500 + lawLevel * 200
}

/**
 * Calculate reputation loss
 */
function calculateRepLoss(lawLevel: number): number {
  return 5 + lawLevel * 2
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseContrabandOptions {
  /** Whether to poll (default: true when docked) */
  poll?: boolean
}

export interface UseContrabandResult {
  /** Contraband status */
  status: ContrabandStatus | undefined
  /** Whether player has any contraband */
  hasContraband: boolean
  /** Whether inspection is likely */
  isAtRisk: boolean
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for contraband status
 */
export function useContraband(
  options: UseContrabandOptions = {}
): UseContrabandResult {
  const { poll = true } = options
  const sessionId = useActiveSession()

  // Fetch required state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null
    const [ship, commodities, locations, factions] = await Promise.all([
      api.queryState<Ship>(sessionId, 'playerShip'),
      api.queryState<Record<string, Commodity>>(sessionId, 'commodities'),
      api.queryState<Record<string, Location>>(sessionId, 'locations'),
      api.queryState<Record<string, Faction>>(sessionId, 'factions'),
    ])
    return { ship, commodities, locations, factions }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `contraband-${sessionId}` : null,
    fetcher,
    {
      refreshInterval: poll ? 2000 : 0,
      revalidateOnFocus: true,
    }
  )

  // Calculate contraband status
  const { status, hasContraband, isAtRisk } = useMemo(() => {
    if (!data?.ship || !data.commodities || !data.locations) {
      return { status: undefined, hasContraband: false, isAtRisk: false }
    }

    const { ship, commodities, locations, factions } = data

    // Find contraband items
    const contrabandItems: { commodityId: string; name: string; quantity: number }[] =
      []
    for (const item of ship.cargo?.items ?? []) {
      const commodity = commodities[item.commodityId]
      if (commodity?.illegal) {
        contrabandItems.push({
          commodityId: item.commodityId,
          name: commodity.name,
          quantity: item.quantity,
        })
      }
    }

    const hasAnyContraband = contrabandItems.length > 0

    // Get current location info
    const location = ship.locationId ? locations[ship.locationId] : null
    const lawLevel = location?.lawLevel ?? 1
    const dominantFactionId = location?.dominantFaction
    const dominantFaction = dominantFactionId ? factions?.[dominantFactionId] : null

    // Calculate risks
    const inspectionRisk = calculateInspectionRisk(lawLevel, hasAnyContraband)
    const potentialFine = calculatePotentialFine(lawLevel)
    const potentialRepLoss = calculateRepLoss(lawLevel)

    const contrabandStatus: ContrabandStatus = {
      hasContraband: hasAnyContraband,
      items: contrabandItems,
      currentLawLevel: lawLevel,
      lawLevelLabel: getLawLevelLabel(lawLevel),
      inspectionRisk,
      inspectionRiskLabel: getInspectionRiskLabel(inspectionRisk),
      potentialFine,
      potentialRepLoss,
      dominantFaction: dominantFactionId,
      dominantFactionName: dominantFaction?.name,
    }

    return {
      status: contrabandStatus,
      hasContraband: hasAnyContraband,
      isAtRisk: hasAnyContraband && inspectionRisk > 0,
    }
  }, [data])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    status,
    hasContraband,
    isAtRisk,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for contraband (for cache invalidation)
 */
export function getContrabandKey(sessionId: string | null): string | null {
  return sessionId ? `contraband-${sessionId}` : null
}
