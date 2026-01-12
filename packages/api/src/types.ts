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
export interface GameStatusSummary {
  sessionId: string;
  time: string;         // Formatted time
  timeRaw: number;      // Hours since start
  credits: number;
  ship: {
    name: string;
    class: string;
    location: string | null;
    docked: boolean;
    inTransit: boolean;
    fuel: number;
    maxFuel: number;
    cargo: number;
    maxCargo: number;
    crew: number;
    maxCrew: number;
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
