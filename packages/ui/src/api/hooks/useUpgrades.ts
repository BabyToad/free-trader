/**
 * useUpgrades Hook
 *
 * Fetches ship upgrade data and provides display-formatted upgrade info.
 * Supports listing available upgrades, installed upgrades, and stored upgrades.
 */

import useSWR from 'swr'
import { useCallback, useMemo } from 'react'
import { useActiveSession } from '../../context/GameContext'
import * as api from '../client'
import type { ApiError } from '../types'

// ============================================================================
// TYPES
// ============================================================================

interface ShipUpgrade {
  id: string
  name: string
  description: string
  category: 'cargo' | 'fuel' | 'hull' | 'engine' | 'utility'
  basePrice: number
  slotCost: number
  maxStack: number
  maintenanceIncrease: number
  effects: UpgradeEffect[]
  factionRequirement?: {
    factionId: string
    minReputation: number
  }
}

interface UpgradeEffect {
  type: 'cargo_capacity' | 'fuel_capacity' | 'fuel_efficiency' | 'hull_points' | 'speed_modifier'
  value: number
  stackDecrement?: number
}

interface InstalledUpgrade {
  upgradeId: string
  installedAt: number
  stackNumber: number
}

interface StoredUpgrade {
  upgradeId: string
  storedAt: number
}

interface FactionReputation {
  factionId: string
  reputation: number
}

interface ShipClass {
  id: string
  name: string
  upgradeSlots: number
}

// Display types
export interface DisplayUpgrade {
  id: string
  name: string
  description: string
  category: string
  categoryLabel: string
  price: number
  priceFormatted: string
  slotCost: number
  maxStack: number
  currentStack: number
  canInstall: boolean
  cannotInstallReason?: string
  effectsDescription: string
  maintenanceIncrease: number
  factionRequired?: {
    factionId: string
    factionName: string
    minReputation: number
    currentReputation: number
    hasRequiredRep: boolean
  }
}

export interface DisplayInstalledUpgrade {
  upgradeId: string
  name: string
  description: string
  category: string
  categoryLabel: string
  stackNumber: number
  effectsDescription: string
  removalCost: number
  removalCostFormatted: string
}

export interface DisplayStoredUpgrade {
  upgradeId: string
  name: string
  description: string
  category: string
  categoryLabel: string
}

// ============================================================================
// FORMATTERS
// ============================================================================

const CATEGORY_LABELS: Record<string, string> = {
  cargo: 'Cargo',
  fuel: 'Fuel',
  hull: 'Hull',
  engine: 'Engine',
  utility: 'Utility',
}

function formatEffects(effects: UpgradeEffect[]): string {
  return effects.map(e => {
    switch (e.type) {
      case 'cargo_capacity':
        return `+${e.value} cargo`
      case 'fuel_capacity':
        return `+${e.value} fuel`
      case 'fuel_efficiency':
        return `${e.value > 0 ? '+' : ''}${Math.round(e.value * 100)}% fuel efficiency`
      case 'hull_points':
        return `+${e.value} hull`
      case 'speed_modifier':
        return `${e.value > 0 ? '+' : ''}${Math.round(e.value * 100)}% speed`
      default:
        return `${e.type}: ${e.value}`
    }
  }).join(', ')
}

function formatPrice(price: number): string {
  return price.toLocaleString() + ' CGC'
}

// ============================================================================
// HOOK
// ============================================================================

export interface UseUpgradesOptions {
  /** Filter by category */
  category?: string
}

export interface UseUpgradesResult {
  /** All available upgrades (that can be purchased) */
  available: DisplayUpgrade[]
  /** Upgrades installed on current ship */
  installed: DisplayInstalledUpgrade[]
  /** Upgrades in storage */
  stored: DisplayStoredUpgrade[]
  /** Total slots used on ship */
  slotsUsed: number
  /** Total slots available on ship */
  slotsTotal: number
  /** Loading state */
  isLoading: boolean
  /** Error state */
  error: ApiError | undefined
  /** Manual refresh */
  refresh: () => Promise<void>
}

export function useUpgrades(options: UseUpgradesOptions = {}): UseUpgradesResult {
  const { category } = options
  const sessionId = useActiveSession()

  const fetcher = useCallback(async () => {
    if (!sessionId) return null

    const [
      upgrades,
      installedUpgrades,
      storedUpgrades,
      shipClassId,
      shipClasses,
      playerRep,
      factions,
      credits,
      isDocked,
    ] = await Promise.all([
      api.queryState<Record<string, ShipUpgrade>>(sessionId, 'upgrades'),
      api.queryState<InstalledUpgrade[]>(sessionId, 'playerShip.upgrades').catch(() => []),
      api.queryState<StoredUpgrade[]>(sessionId, 'player.storedUpgrades').catch(() => []),
      api.queryState<string>(sessionId, 'playerShip.classId').catch(() => null),
      api.queryState<Record<string, ShipClass>>(sessionId, 'shipClasses'),
      api.queryState<FactionReputation[]>(sessionId, 'player.reputation').catch(() => []),
      api.queryState<Record<string, { id: string; name: string }>>(sessionId, 'factions'),
      api.queryState<number>(sessionId, 'player.credits'),
      api.queryState<boolean>(sessionId, 'playerShip.docked').catch(() => false),
    ])

    return {
      upgrades,
      installedUpgrades: installedUpgrades ?? [],
      storedUpgrades: storedUpgrades ?? [],
      shipClassId,
      shipClasses,
      playerRep: playerRep ?? [],
      factions,
      credits,
      isDocked,
    }
  }, [sessionId])

  const { data, error, isLoading, mutate } = useSWR(
    sessionId ? `upgrades-${sessionId}` : null,
    fetcher,
    { revalidateOnFocus: true }
  )

  const result = useMemo(() => {
    if (!data?.upgrades || !data.shipClassId) {
      return {
        available: [],
        installed: [],
        stored: [],
        slotsUsed: 0,
        slotsTotal: 0,
      }
    }

    const {
      upgrades,
      installedUpgrades,
      storedUpgrades,
      shipClassId,
      shipClasses,
      playerRep,
      factions,
      credits,
      isDocked,
    } = data

    // Build reputation lookup
    const repMap = new Map<string, number>()
    for (const rep of playerRep) {
      repMap.set(rep.factionId, rep.reputation)
    }

    // Calculate installed counts per upgrade
    const installedCounts = new Map<string, number>()
    let slotsUsed = 0
    for (const inst of installedUpgrades) {
      const count = installedCounts.get(inst.upgradeId) ?? 0
      installedCounts.set(inst.upgradeId, count + 1)
      const upgrade = upgrades[inst.upgradeId]
      if (upgrade) {
        slotsUsed += upgrade.slotCost
      }
    }

    const shipClass = shipClasses[shipClassId]
    const slotsTotal = shipClass?.upgradeSlots ?? 0

    // Build available upgrades list
    let available: DisplayUpgrade[] = Object.values(upgrades).map(upgrade => {
      const currentStack = installedCounts.get(upgrade.id) ?? 0
      const canAfford = credits >= upgrade.basePrice
      const hasSlots = slotsUsed + upgrade.slotCost <= slotsTotal
      const notMaxStacked = currentStack < upgrade.maxStack

      // Check faction requirement
      let hasRequiredRep = true
      let factionRequired: DisplayUpgrade['factionRequired'] = undefined
      if (upgrade.factionRequirement) {
        const currentRep = repMap.get(upgrade.factionRequirement.factionId) ?? 0
        hasRequiredRep = currentRep >= upgrade.factionRequirement.minReputation
        const faction = factions[upgrade.factionRequirement.factionId]
        factionRequired = {
          factionId: upgrade.factionRequirement.factionId,
          factionName: faction?.name ?? upgrade.factionRequirement.factionId,
          minReputation: upgrade.factionRequirement.minReputation,
          currentReputation: currentRep,
          hasRequiredRep,
        }
      }

      // Determine if can install
      let canInstall = canAfford && hasSlots && notMaxStacked && hasRequiredRep && isDocked
      let cannotInstallReason: string | undefined

      if (!isDocked) {
        cannotInstallReason = 'Must be docked'
      } else if (!canAfford) {
        cannotInstallReason = 'Insufficient credits'
      } else if (!hasSlots) {
        cannotInstallReason = 'No upgrade slots available'
      } else if (!notMaxStacked) {
        cannotInstallReason = 'Maximum stack reached'
      } else if (!hasRequiredRep) {
        cannotInstallReason = `Requires ${factionRequired?.minReputation}+ rep with ${factionRequired?.factionName}`
      }

      return {
        id: upgrade.id,
        name: upgrade.name,
        description: upgrade.description,
        category: upgrade.category,
        categoryLabel: CATEGORY_LABELS[upgrade.category] ?? upgrade.category,
        price: upgrade.basePrice,
        priceFormatted: formatPrice(upgrade.basePrice),
        slotCost: upgrade.slotCost,
        maxStack: upgrade.maxStack,
        currentStack,
        canInstall,
        cannotInstallReason,
        effectsDescription: formatEffects(upgrade.effects),
        maintenanceIncrease: upgrade.maintenanceIncrease,
        factionRequired,
      }
    })

    // Filter by category
    if (category) {
      available = available.filter(u => u.category === category)
    }

    // Sort by category, then name
    available.sort((a, b) => {
      if (a.category !== b.category) {
        return a.category.localeCompare(b.category)
      }
      return a.name.localeCompare(b.name)
    })

    // Build installed upgrades list
    const installed: DisplayInstalledUpgrade[] = installedUpgrades.map(inst => {
      const upgrade = upgrades[inst.upgradeId]
      const removalCost = Math.floor((upgrade?.basePrice ?? 0) * 0.2)
      return {
        upgradeId: inst.upgradeId,
        name: upgrade?.name ?? inst.upgradeId,
        description: upgrade?.description ?? '',
        category: upgrade?.category ?? 'utility',
        categoryLabel: CATEGORY_LABELS[upgrade?.category ?? 'utility'] ?? 'Utility',
        stackNumber: inst.stackNumber,
        effectsDescription: upgrade ? formatEffects(upgrade.effects) : '',
        removalCost,
        removalCostFormatted: formatPrice(removalCost),
      }
    })

    // Build stored upgrades list
    const stored: DisplayStoredUpgrade[] = storedUpgrades.map(st => {
      const upgrade = upgrades[st.upgradeId]
      return {
        upgradeId: st.upgradeId,
        name: upgrade?.name ?? st.upgradeId,
        description: upgrade?.description ?? '',
        category: upgrade?.category ?? 'utility',
        categoryLabel: CATEGORY_LABELS[upgrade?.category ?? 'utility'] ?? 'Utility',
      }
    })

    return { available, installed, stored, slotsUsed, slotsTotal }
  }, [data, category])

  const refresh = useCallback(async () => {
    await mutate()
  }, [mutate])

  return {
    ...result,
    isLoading,
    error,
    refresh,
  }
}

/**
 * SWR key for upgrades (for cache invalidation)
 */
export function getUpgradesKey(sessionId: string | null): string | null {
  return sessionId ? `upgrades-${sessionId}` : null
}
