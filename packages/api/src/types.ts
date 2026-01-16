/**
 * API-specific types for Free Trader
 */

import type { LogEntry } from '@free-trader/core';

/** Session metadata stored in index */
export interface SessionMetadata {
  id: string;
  name: string;
  seed: number;
  createdAt: string;
  lastAccessedAt: string;
  gameTime: number; // Hours in game
  credits: number;  // For quick display
}

/** Options for creating a new game session */
export interface CreateSessionOptions {
  name?: string;
  seed?: number;
}

/** Game status summary for quick queries */
/** Cargo item in ship hold */
export interface CargoItemInfo {
  commodityId: string;
  name: string;
  quantity: number;
  purchasePrice: number;  // What we paid per unit
  purchaseLocation: string;
}

/** Crew member info */
export interface CrewMemberInfo {
  id: string;
  name: string;
  role: string;
  skill: number;
  loyalty: number;
  wage: number;
}

/** Travel info when in transit */
export interface TravelInfo {
  from: string;
  to: string;
  departedAt: number;
  arrivesAt: number;
  progress: number;  // 0-100%
}

export interface GameStatusSummary {
  sessionId: string;
  time: string;         // Formatted time
  timeRaw: number;      // Hours since start
  speed: 0 | 1 | 2 | 3; // Game speed: 0=paused, 1=normal, 2=fast, 3=fastest
  credits: number;
  ship: {
    name: string;
    class: string;
    location: string | null;
    docked: boolean;
    inTransit: boolean;
    fuel: number;
    maxFuel: number;
    hull: number;
    maxHull: number;
    cargo: number;
    maxCargo: number;
    cargoItems: CargoItemInfo[];
    crew: number;
    maxCrew: number;
    crewMembers: CrewMemberInfo[];
    travel: TravelInfo | null;
  } | null;
}

/** Market info for a location */
export interface MarketInfo {
  locationId: string;
  locationName: string;
  prices: Record<string, {
    commodityId: string;
    name: string;
    price: number;
    illegal: boolean;
    inCargo?: number;
  }>;
}

/** Route info from current location */
export interface RouteInfo {
  destinationId: string;
  destinationName: string;
  description: string;
  hours: number;
  fuelCost: number;
  hazardLevel: number;
  canAffordFuel: boolean;
}

/** API response wrapper */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

/** Command execution result with optional state */
export interface ExecuteCommandResult {
  success: boolean;
  message: string;
  error?: string;
  logs?: LogEntry[];
  status?: GameStatusSummary;
}

/** Location info for star map */
export interface LocationMapInfo {
  id: string;
  name: string;
  systemId: string;
  type: 'planet' | 'moon' | 'station' | 'asteroid' | 'planetoid' | 'settlement' | 'gas_giant';
  coordinates: { x: number; y: number };
  population: number;
  techLevel: number;
  lawLevel: number;
  description: string;
  dominantFaction?: string;
  fuelAvailable: boolean;
  repairAvailable: boolean;
}

/** Route info for star map */
export interface RouteMapInfo {
  from: string;
  to: string;
  baseHours: number;
  fuelCost: number;
  hazardLevel: number;
}

/** System info for star map */
export interface SystemMapInfo {
  id: string;
  name: string;
  description: string;
  locationIds: string[];
}

/** Full map data */
export interface MapData {
  systems: SystemMapInfo[];
  locations: LocationMapInfo[];
  routes: RouteMapInfo[];
  currentLocationId: string | null;
  shipInTransit: boolean;
}
