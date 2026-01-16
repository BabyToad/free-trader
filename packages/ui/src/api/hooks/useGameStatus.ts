/**
 * useGameStatus Hook
 *
 * Polls game status with SWR, with smart refresh behavior:
 * - Polls every 2 seconds when game is unpaused
 * - Pauses polling when tab is not visible
 * - Provides formatted display-ready status
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { GameStatusSummary, DisplayStatus, ApiError, DisplayCargoItem, DisplayCrewMember, DisplayTravel } from '../types'

// ============================================================================
// CONSTANTS
// ============================================================================

/** Polling interval when game is active (ms) */
const POLL_INTERVAL_ACTIVE = 2000

// ============================================================================
// FORMATTERS
// ============================================================================

/**
 * Format credits with thousands separator
 */
function formatCredits(credits: number): string {
  return credits.toLocaleString() + ' CGC'
}

/**
 * Get skill label from skill level
 */
function getSkillLabel(skill: number): string {
  if (skill >= 5) return 'Expert'
  if (skill >= 4) return 'Skilled'
  if (skill >= 3) return 'Competent'
  if (skill >= 2) return 'Novice'
  return 'Green'
}

/**
 * Get loyalty label from loyalty percentage
 */
function getLoyaltyLabel(loyalty: number): string {
  if (loyalty >= 80) return 'Devoted'
  if (loyalty >= 60) return 'Loyal'
  if (loyalty >= 40) return 'Neutral'
  if (loyalty >= 20) return 'Wavering'
  return 'Disloyal'
}

/**
 * Format hours to readable duration
 */
function formatEta(hours: number): string {
  if (hours < 1) return 'Arriving soon'
  if (hours < 24) return `${Math.round(hours)}h`
  const days = Math.floor(hours / 24)
  const remainingHours = Math.round(hours % 24)
  if (remainingHours === 0) return `${days}d`
  return `${days}d ${remainingHours}h`
}

/**
 * Transform API status to display-ready format
 */
function toDisplayStatus(status: GameStatusSummary): DisplayStatus {
  // Transform cargo items
  const cargoItems: DisplayCargoItem[] = status.ship?.cargoItems?.map(item => ({
    commodityId: item.commodityId,
    name: item.name,
    quantity: item.quantity,
    purchasePrice: item.purchasePrice,
    purchaseLocation: item.purchaseLocation,
  })) ?? []

  // Transform crew members
  const crewMembers: DisplayCrewMember[] = status.ship?.crewMembers?.map(member => ({
    id: member.id,
    name: member.name,
    role: member.role,
    roleLabel: member.role.charAt(0).toUpperCase() + member.role.slice(1),
    skill: member.skill,
    skillLabel: getSkillLabel(member.skill),
    loyalty: member.loyalty,
    loyaltyLabel: getLoyaltyLabel(member.loyalty),
    wage: member.wage,
  })) ?? []

  // Transform travel info
  let travel: DisplayTravel | null = null
  if (status.ship?.travel) {
    const etaHours = Math.max(0, status.ship.travel.arrivesAt - status.timeRaw)
    travel = {
      from: status.ship.travel.from,
      to: status.ship.travel.to,
      progress: status.ship.travel.progress,
      etaHours,
      etaFormatted: formatEta(etaHours),
    }
  }

  return {
    time: status.time,
    speed: status.speed,
    credits: status.credits,
    creditsFormatted: formatCredits(status.credits),
    ship: status.ship
      ? {
          name: status.ship.name,
          class: status.ship.class,
          location: status.ship.location ?? 'In Transit',
          inTransit: status.ship.inTransit,
          docked: status.ship.docked,
          fuel: status.ship.fuel,
          maxFuel: status.ship.maxFuel,
          fuelPercent: (status.ship.fuel / status.ship.maxFuel) * 100,
          hull: status.ship.hull,
          maxHull: status.ship.maxHull,
          hullPercent: (status.ship.hull / status.ship.maxHull) * 100,
          cargo: status.ship.cargo,
          maxCargo: status.ship.maxCargo,
          cargoPercent: (status.ship.cargo / status.ship.maxCargo) * 100,
          cargoItems,
          crew: status.ship.crew,
          maxCrew: status.ship.maxCrew,
          crewMembers,
          travel,
        }
      : null,
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseGameStatusOptions {
  /** Whether to poll for updates (default: true) */
  poll?: boolean
  /** Custom poll interval in ms */
  pollInterval?: number
}

export interface UseGameStatusResult {
  /** Raw API status */
  status: GameStatusSummary | undefined
  /** Display-formatted status */
  display: DisplayStatus | undefined
  /** Loading state */
  isLoading: boolean
  /** Revalidating state */
  isValidating: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for game status with polling
 */
export function useGameStatus(
  options: UseGameStatusOptions = {}
): UseGameStatusResult {
  const { poll = true, pollInterval } = options
  const sessionId = useActiveSession()

  // SWR fetcher
  const fetcher = useCallback(async () => {
    if (!sessionId) return undefined
    return api.getStatus(sessionId)
  }, [sessionId])

  // Determine refresh interval based on tab visibility
  const getRefreshInterval = useCallback(() => {
    if (!poll) return 0
    if (typeof document !== 'undefined' && document.hidden) return 0
    return pollInterval ?? POLL_INTERVAL_ACTIVE
  }, [poll, pollInterval])

  // SWR query
  const { data, error, isLoading, isValidating, mutate } = useSWR<
    GameStatusSummary | undefined,
    ApiError
  >(sessionId ? `status-${sessionId}` : null, fetcher, {
    refreshInterval: getRefreshInterval(),
    revalidateOnFocus: true,
    revalidateOnReconnect: true,
    dedupingInterval: 1000,
  })

  // Display-formatted status
  const display = useMemo(() => {
    if (!data) return undefined
    return toDisplayStatus(data)
  }, [data])

  // Manual refresh
  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    status: data,
    display,
    isLoading,
    isValidating,
    error,
    refresh,
  }
}

/**
 * SWR key for game status (for cache invalidation)
 */
export function getStatusKey(sessionId: string | null): string | null {
  return sessionId ? `status-${sessionId}` : null
}
