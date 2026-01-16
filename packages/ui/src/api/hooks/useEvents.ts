/**
 * useEvents Hook
 *
 * Fetches active events with SWR.
 * Provides display-formatted events with choices for interactive responses.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError, DisplayEvent, DisplayEventChoice } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface GameEvent {
  id: string
  type: 'news' | 'market' | 'encounter' | 'faction' | 'personal' | 'opportunity'
  title: string
  description: string
  triggeredAt: number
  expiresAt?: number
  effects: EventEffect[]
  choices?: EventChoice[]
  resolvedAt?: number
  chosenOptionId?: string
}

interface EventChoice {
  id: string
  text: string
  effects: EventEffect[]
  requirements?: ChoiceRequirement[]
}

interface EventEffect {
  type: string
  target: string
  value: number | string
}

interface ChoiceRequirement {
  type: 'credits' | 'reputation' | 'cargo' | 'crew_skill'
  target: string
  minimum: number
}

interface PlayerState {
  credits: number
  reputation: { factionId: string; reputation: number }[]
}

// ============================================================================
// FORMATTERS
// ============================================================================

/**
 * Format time remaining for display
 */
function formatTimeRemaining(hours: number): string {
  if (hours < 0) return 'Expired'
  if (hours < 1) return '<1h remaining'
  if (hours < 24) return `${Math.floor(hours)}h remaining`
  const days = Math.floor(hours / 24)
  return `${days}d remaining`
}

/**
 * Describe effect for display
 */
function describeEffect(effect: EventEffect): {
  description: string
  isNegative: boolean
} {
  switch (effect.type) {
    case 'credits_change': {
      const value = typeof effect.value === 'number' ? effect.value : 0
      const isNegative = value < 0
      return {
        description: isNegative
          ? `Lose ${Math.abs(value).toLocaleString()} CGC`
          : `Gain ${value.toLocaleString()} CGC`,
        isNegative,
      }
    }
    case 'hull_damage': {
      const value = typeof effect.value === 'number' ? effect.value : 0
      return {
        description: `Take ${value} hull damage`,
        isNegative: true,
      }
    }
    case 'cargo_damage': {
      const value = typeof effect.value === 'number' ? effect.value : 0
      return {
        description: `Lose ${value}% of cargo`,
        isNegative: true,
      }
    }
    case 'reputation_change': {
      const value = typeof effect.value === 'number' ? effect.value : 0
      const isNegative = value < 0
      return {
        description: isNegative
          ? `Lose ${Math.abs(value)} reputation`
          : `Gain ${value} reputation`,
        isNegative,
      }
    }
    case 'inspection_meta':
      return {
        description: 'Inspection outcome varies',
        isNegative: false,
      }
    default:
      return {
        description: `${effect.type}: ${effect.value}`,
        isNegative: false,
      }
  }
}

/**
 * Check if choice requirements are met
 */
function checkRequirements(
  requirements: ChoiceRequirement[] | undefined,
  player: PlayerState
): { available: boolean; reason?: string } {
  if (!requirements || requirements.length === 0) {
    return { available: true }
  }

  for (const req of requirements) {
    switch (req.type) {
      case 'credits':
        if (player.credits < req.minimum) {
          return {
            available: false,
            reason: `Requires ${req.minimum.toLocaleString()} CGC`,
          }
        }
        break
      case 'reputation': {
        const rep = player.reputation.find(r => r.factionId === req.target)
        if (!rep || rep.reputation < req.minimum) {
          return {
            available: false,
            reason: `Requires ${req.minimum} reputation`,
          }
        }
        break
      }
      // cargo and crew_skill checks would need more state
    }
  }

  return { available: true }
}

/**
 * Transform choice to display format
 */
function toDisplayChoice(
  choice: EventChoice,
  player: PlayerState
): DisplayEventChoice {
  const { available, reason } = checkRequirements(choice.requirements, player)

  return {
    id: choice.id,
    text: choice.text,
    isAvailable: available,
    unavailableReason: reason,
    effects: choice.effects.map(e => {
      const { description, isNegative } = describeEffect(e)
      return { type: e.type, description, isNegative }
    }),
  }
}

/**
 * Transform event to display format
 */
function toDisplayEvent(
  event: GameEvent,
  currentTime: number,
  player: PlayerState
): DisplayEvent {
  const timeRemaining = event.expiresAt ? event.expiresAt - currentTime : undefined
  const hasChoices = event.choices && event.choices.length > 0

  return {
    id: event.id,
    type: event.type,
    title: event.title,
    description: event.description,
    triggeredAt: event.triggeredAt,
    expiresAt: event.expiresAt,
    timeRemaining,
    timeRemainingFormatted: timeRemaining !== undefined
      ? formatTimeRemaining(timeRemaining)
      : undefined,
    isUrgent: timeRemaining !== undefined && timeRemaining < 24 && timeRemaining > 0,
    choices: hasChoices
      ? event.choices!.map(c => toDisplayChoice(c, player))
      : undefined,
    requiresResponse: hasChoices === true && !event.resolvedAt,
  }
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseEventsOptions {
  /** Whether to poll for updates (default: true for events) */
  poll?: boolean
  /** Poll interval in ms (default: 2000) */
  pollInterval?: number
}

export interface UseEventsResult {
  /** Active events requiring response */
  activeEvents: DisplayEvent[]
  /** Most urgent event (if any) */
  urgentEvent: DisplayEvent | undefined
  /** Count of events needing response */
  pendingCount: number
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

/**
 * Hook for active events
 */
export function useEvents(options: UseEventsOptions = {}): UseEventsResult {
  const { poll = true, pollInterval = 2000 } = options
  const sessionId = useActiveSession()

  // Fetch events and player state
  const fetcher = useCallback(async () => {
    if (!sessionId) return null
    const [activeEvents, time, credits, reputation] = await Promise.all([
      api.queryState<GameEvent[]>(sessionId, 'activeEvents'),
      api.queryState<number>(sessionId, 'time'),
      api.queryState<number>(sessionId, 'player.credits'),
      api.queryState<{ factionId: string; reputation: number }[]>(
        sessionId,
        'player.reputation'
      ),
    ])
    return {
      activeEvents,
      time,
      player: { credits, reputation: reputation ?? [] },
    }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `events-${sessionId}` : null,
    fetcher,
    {
      refreshInterval: poll ? pollInterval : 0,
      revalidateOnFocus: true,
    }
  )

  // Transform to display format
  const { activeEvents, urgentEvent, pendingCount } = useMemo(() => {
    if (!data?.activeEvents || !data.time) {
      return { activeEvents: [], urgentEvent: undefined, pendingCount: 0 }
    }

    const { activeEvents: events, time, player } = data

    // Filter to unresolved events and transform
    const displayEvents = events
      .filter(e => !e.resolvedAt)
      .map(e => toDisplayEvent(e, time, player))
      .sort((a, b) => {
        // Urgent first, then by time remaining
        if (a.isUrgent && !b.isUrgent) return -1
        if (!a.isUrgent && b.isUrgent) return 1
        return (a.timeRemaining ?? Infinity) - (b.timeRemaining ?? Infinity)
      })

    // Find most urgent event requiring response
    const urgent = displayEvents.find(e => e.requiresResponse && e.isUrgent)

    // Count events needing response
    const pending = displayEvents.filter(e => e.requiresResponse).length

    return {
      activeEvents: displayEvents,
      urgentEvent: urgent,
      pendingCount: pending,
    }
  }, [data])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    activeEvents,
    urgentEvent,
    pendingCount,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for events (for cache invalidation)
 */
export function getEventsKey(sessionId: string | null): string | null {
  return sessionId ? `events-${sessionId}` : null
}
