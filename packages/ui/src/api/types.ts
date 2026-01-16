/**
 * UI API Types
 *
 * Re-exports from @free-trader/api and @free-trader/core,
 * plus UI-specific extensions for loading states and errors.
 */

// Re-export API types
export type {
  SessionMetadata,
  CreateSessionOptions,
  GameStatusSummary,
  MarketInfo,
  RouteInfo,
  ExecuteCommandResult,
  CargoItemInfo,
  CrewMemberInfo,
  TravelInfo,
  LocationMapInfo,
  RouteMapInfo,
  SystemMapInfo,
  MapData,
} from '@free-trader/api'

// Re-import for use in this file
import type { SessionMetadata as SessionMetadataType } from '@free-trader/api'

// Re-export core types we need in the UI
export type {
  LogEntry,
  LogEntryType,
  Commodity,
  CommodityCategory,
  CommodityId,
  Location,
  LocationId,
  LocationType,
  Ship,
  ShipClass,
  CrewMember,
  CrewRole,
  GameSpeed,
  FactionId,
} from '@free-trader/core'

// ============================================================================
// UI-SPECIFIC TYPES
// ============================================================================

/** Standardized API error shape */
export interface ApiError {
  type: 'network' | 'server' | 'validation' | 'not_found' | 'unknown'
  message: string
  status?: number
  details?: unknown
}

/** Generic query result shape for all hooks */
export interface QueryResult<T> {
  data: T | undefined
  error: ApiError | undefined
  isLoading: boolean
  isValidating: boolean
  mutate: () => Promise<T | undefined>
}

/** Mutation result shape for command execution */
export interface MutationResult<T, P = unknown> {
  execute: (params: P) => Promise<T>
  isExecuting: boolean
  error: ApiError | undefined
  reset: () => void
}

/** Session state stored in context */
export interface SessionState {
  activeSessionId: string | null
  sessions: SessionMetadataType[]
  isLoading: boolean
  error: ApiError | undefined
}

/** Market item with UI display properties */
export interface MarketItem {
  commodityId: string
  name: string
  price: number
  previousPrice?: number
  change?: number
  supply: 'rare' | 'low' | 'medium' | 'high'
  illegal: boolean
  inCargo: number
}

/** Route with UI display properties */
export interface RouteDisplay {
  destinationId: string
  destinationName: string
  description: string
  hours: number
  fuelCost: number
  hazardLevel: number
  canAfford: boolean
  hazardLabel: 'safe' | 'low' | 'moderate' | 'dangerous'
}

/** Log entry with formatted display time */
export interface DisplayLogEntry {
  id: string
  time: string
  message: string
  type: 'info' | 'success' | 'warning' | 'error'
  rawTime: number
}

/** Display-ready cargo item with profit/loss info */
export interface DisplayCargoItem {
  commodityId: string
  name: string
  quantity: number
  purchasePrice: number
  purchaseLocation: string
  currentPrice?: number  // If at a market
  profitLoss?: number    // Per unit gain/loss
}

/** Display-ready crew member */
export interface DisplayCrewMember {
  id: string
  name: string
  role: string
  roleLabel: string  // Capitalized
  skill: number
  skillLabel: string  // e.g., "Skilled", "Expert"
  loyalty: number
  loyaltyLabel: string  // e.g., "Loyal", "Wavering"
  wage: number
}

/** Display-ready travel info */
export interface DisplayTravel {
  from: string
  to: string
  progress: number
  etaHours: number
  etaFormatted: string
}

/** Game status formatted for UI components */
export interface DisplayStatus {
  time: string
  speed: 0 | 1 | 2 | 3
  credits: number
  creditsFormatted: string
  ship: {
    name: string
    class: string
    location: string
    inTransit: boolean
    docked: boolean
    fuel: number
    maxFuel: number
    fuelPercent: number
    hull: number
    maxHull: number
    hullPercent: number
    cargo: number
    maxCargo: number
    cargoPercent: number
    cargoItems: DisplayCargoItem[]
    crew: number
    maxCrew: number
    crewMembers: DisplayCrewMember[]
    travel: DisplayTravel | null
  } | null
}

// ============================================================================
// PHASE 4: NEWS, MISSIONS, FACTIONS, EVENTS
// ============================================================================

/** News headline display data */
export interface DisplayNewsHeadline {
  id: string
  type: 'market' | 'faction' | 'discovery' | 'conflict' | 'political'
  title: string
  description: string
  publishedAt: number
  expiresAt: number
  locationId?: string
  factionId?: string
  commodityId?: string
  ageFormatted: string
  isExpired: boolean
  hasActiveEffects: boolean
}

/** News effect display data */
export interface DisplayNewsEffect {
  type: 'price_modifier' | 'route_hazard' | 'faction_access' | 'demand_change'
  target: string
  value: number
  expiresAt: number
  description: string
}

/** Mission display data */
export interface DisplayMission {
  id: string
  type: 'cargo_delivery' | 'smuggling_run' | 'passenger_transport' | 'courier' | 'salvage'
  factionId: string
  factionName: string
  title: string
  description: string
  origin: string
  originName: string
  destination?: string
  destinationName?: string
  cargo?: {
    commodityId: string
    commodityName: string
    quantity: number
  }
  deadline: number
  deadlineFormatted: string
  timeRemaining: number
  timeRemainingFormatted: string
  isUrgent: boolean
  reward: {
    credits: number
    creditsFormatted: string
    reputation: number
  }
  status: 'available' | 'active' | 'completed' | 'failed' | 'abandoned'
}

/** Faction display data */
export interface DisplayFaction {
  id: string
  name: string
  description: string
  type: 'great_power' | 'trading_company' | 'criminal' | 'pirate' | 'military' | 'religious' | 'mercenary' | 'local'
  headquarters?: string
  headquartersName?: string
  tradeModifier: number
  tradeModifierPercent: string
  reputation: number
  reputationTier: 'hostile' | 'unfriendly' | 'neutral' | 'friendly' | 'allied'
  reputationLabel: string
  priceModifier: number
  priceModifierPercent: string
}

/** Event choice display data */
export interface DisplayEventChoice {
  id: string
  text: string
  isAvailable: boolean
  unavailableReason?: string
  effects: {
    type: string
    description: string
    isNegative: boolean
  }[]
}

/** Active event display data */
export interface DisplayEvent {
  id: string
  type: 'news' | 'market' | 'encounter' | 'faction' | 'personal' | 'opportunity'
  title: string
  description: string
  triggeredAt: number
  expiresAt?: number
  timeRemaining?: number
  timeRemainingFormatted?: string
  isUrgent: boolean
  choices?: DisplayEventChoice[]
  requiresResponse: boolean
}

/** Contraband status for UI warnings */
export interface ContrabandStatus {
  hasContraband: boolean
  items: {
    commodityId: string
    name: string
    quantity: number
  }[]
  currentLawLevel: number
  lawLevelLabel: 'lawless' | 'low' | 'medium' | 'high' | 'strict'
  inspectionRisk: number
  inspectionRiskLabel: 'none' | 'low' | 'medium' | 'high'
  potentialFine: number
  potentialRepLoss: number
  dominantFaction?: string
  dominantFactionName?: string
}
