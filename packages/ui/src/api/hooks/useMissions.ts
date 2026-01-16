/**
 * useMissions Hook
 *
 * Fetches mission data with SWR.
 * Provides display-formatted missions for available, active, and completed states.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError, DisplayMission } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface MissionState {
  available: Record<string, Mission[]>
  active: Mission[]
  completed: Mission[]
}

interface Mission {
  id: string
  type: 'cargo_delivery' | 'smuggling_run' | 'passenger_transport' | 'courier' | 'salvage'
  factionId: string
  title: string
  description: string
  origin: string
  destination?: string
  cargo?: {
    commodityId: string
    quantity: number
  }
  offeredAt: number
  deadline: number
  expiresFromBoardAt: number
  reward: {
    credits: number
    reputation: number
    items?: unknown[]
  }
  status: 'available' | 'active' | 'completed' | 'failed' | 'abandoned'
  acceptedAt?: number
  completedAt?: number
}

interface Faction {
  id: string
  name: string
}

interface Location {
  id: string
  name: string
}

interface Commodity {
  id: string
  name: string
}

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
 * Format deadline time
 */
function formatDeadline(deadline: number, currentTime: number): string {
  const hours = deadline - currentTime
  if (hours < 0) return 'Expired'
  if (hours < 1) return 'Less than 1h'
  if (hours < 24) return `${Math.floor(hours)}h remaining`
  const days = Math.floor(hours / 24)
  const remainingHours = Math.floor(hours % 24)
  if (remainingHours === 0) return `${days}d remaining`
  return `${days}d ${remainingHours}h remaining`
}

/**
 * Format time remaining for display
 */
function formatTimeRemaining(hours: number): string {
  if (hours < 0) return 'Overdue'
  if (hours < 1) return '<1h'
  if (hours < 24) return `${Math.floor(hours)}h`
  const days = Math.floor(hours / 24)
  const remainingHours = Math.floor(hours % 24)
  if (remainingHours === 0) return `${days}d`
  return `${days}d ${remainingHours}h`
}

/**
 * Transform mission to display format
 */
function toDisplayMission(
  mission: Mission,
  currentTime: number,
  factions: Record<string, Faction>,
  locations: Record<string, Location>,
  commodities: Record<string, Commodity>
): DisplayMission {
  const timeRemaining = mission.deadline - currentTime

  return {
    id: mission.id,
    type: mission.type,
    factionId: mission.factionId,
    factionName: factions[mission.factionId]?.name ?? 'Unknown',
    title: mission.title,
    description: mission.description,
    origin: mission.origin,
    originName: locations[mission.origin]?.name ?? mission.origin,
    destination: mission.destination,
    destinationName: mission.destination
      ? locations[mission.destination]?.name ?? mission.destination
      : undefined,
    cargo: mission.cargo
      ? {
          commodityId: mission.cargo.commodityId,
          commodityName:
            commodities[mission.cargo.commodityId]?.name ??
            mission.cargo.commodityId,
          quantity: mission.cargo.quantity,
        }
      : undefined,
    deadline: mission.deadline,
    deadlineFormatted: formatDeadline(mission.deadline, currentTime),
    timeRemaining,
    timeRemainingFormatted: formatTimeRemaining(timeRemaining),
    isUrgent: timeRemaining < 48 && timeRemaining > 0,
    reward: {
      credits: mission.reward.credits,
      creditsFormatted: formatCredits(mission.reward.credits),
      reputation: mission.reward.reputation,
    },
    status: mission.status,
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseMissionsOptions {
  /** Whether to poll for updates */
  poll?: boolean
}

export interface UseMissionsResult {
  /** Missions available at current location */
  available: DisplayMission[]
  /** Player's active missions */
  active: DisplayMission[]
  /** Completed/failed/abandoned missions */
  completed: DisplayMission[]
  /** Total active mission count */
  activeCount: number
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for mission data
 */
export function useMissions(options: UseMissionsOptions = {}): UseMissionsResult {
  const { poll = false } = options
  const sessionId = useActiveSession()

  // Fetch all required state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null
    const [missions, time, factions, locations, commodities, shipLocation] =
      await Promise.all([
        api.queryState<MissionState>(sessionId, 'missions'),
        api.queryState<number>(sessionId, 'time'),
        api.queryState<Record<string, Faction>>(sessionId, 'factions'),
        api.queryState<Record<string, Location>>(sessionId, 'locations'),
        api.queryState<Record<string, Commodity>>(sessionId, 'commodities'),
        api.queryState<string>(sessionId, 'playerShip.locationId'),
      ])
    return { missions, time, factions, locations, commodities, shipLocation }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `missions-${sessionId}` : null,
    fetcher,
    {
      refreshInterval: poll ? 5000 : 0,
      revalidateOnFocus: true,
    }
  )

  // Transform to display format
  const { available, active, completed } = useMemo(() => {
    if (!data?.missions || !data.time) {
      return { available: [], active: [], completed: [] }
    }

    const { missions, time, factions, locations, commodities, shipLocation } = data

    // Get available missions at current location
    const locationMissions = shipLocation
      ? missions.available?.[shipLocation] ?? []
      : []

    const availableDisplay = locationMissions
      .filter(m => m.status === 'available' && time < m.expiresFromBoardAt)
      .map(m => toDisplayMission(m, time, factions, locations, commodities))

    // Active missions
    const activeDisplay = (missions.active ?? [])
      .map(m => toDisplayMission(m, time, factions, locations, commodities))
      .sort((a, b) => a.timeRemaining - b.timeRemaining) // Most urgent first

    // Completed missions (most recent first)
    const completedDisplay = (missions.completed ?? [])
      .slice(0, 20)
      .map(m => toDisplayMission(m, time, factions, locations, commodities))

    return {
      available: availableDisplay,
      active: activeDisplay,
      completed: completedDisplay,
    }
  }, [data])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    available,
    active,
    completed,
    activeCount: active.length,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for missions (for cache invalidation)
 */
export function getMissionsKey(sessionId: string | null): string | null {
  return sessionId ? `missions-${sessionId}` : null
}
