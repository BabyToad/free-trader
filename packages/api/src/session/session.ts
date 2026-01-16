/**
 * Session wrapper around a Game instance
 * Provides convenience methods and metadata tracking
 */

import { Game, type GameState, type Command, type CommandResult, type LogEntry } from '@free-trader/core';
import type { SessionMetadata, GameStatusSummary, MarketInfo, RouteInfo, MapData, LocationMapInfo, RouteMapInfo, SystemMapInfo } from '../types.js';

/**
 * Speed multipliers: how many game-minutes pass per real-second
 * Speed 1: 6 game-minutes per real-second (1 hour in 10 seconds)
 * Speed 2: 12 game-minutes per real-second (1 hour in 5 seconds)
 * Speed 3: 30 game-minutes per real-second (1 hour in 2 seconds)
 */
const SPEED_MULTIPLIERS: Record<number, number> = {
  0: 0,
  1: 6,   // 1 hour per 10 seconds
  2: 12,  // 1 hour per 5 seconds
  3: 30,  // 1 hour per 2 seconds
};

/** Maximum hours to advance in a single tick (prevent massive jumps) */
const MAX_TICK_HOURS = 24;

export class Session {
  readonly id: string;
  private game: Game;
  private metadata: SessionMetadata;
  private lastTickTime: number;

  constructor(id: string, game: Game, name: string) {
    this.id = id;
    this.game = game;
    this.lastTickTime = Date.now();
    const state = game.getState();
    this.metadata = {
      id,
      name,
      seed: state.seed,
      createdAt: new Date().toISOString(),
      lastAccessedAt: new Date().toISOString(),
      gameTime: state.time,
      credits: state.player.credits,
    };
  }

  /** Create a new session with a fresh game */
  static create(id: string, name: string, seed?: number): Session {
    const game = new Game(seed);
    return new Session(id, game, name);
  }

  /** Restore a session from serialized game data */
  static restore(id: string, serializedGame: string, metadata: SessionMetadata): Session {
    const game = Game.deserialize(serializedGame);
    const session = new Session(id, game, metadata.name);
    session.metadata = metadata;
    return session;
  }

  /** Execute a command on the game */
  executeCommand(command: Command): CommandResult {
    this.touch();
    const result = this.game.executeCommand(command);
    this.updateMetadata();
    return result;
  }

  /** Get the full game state */
  getState(): GameState {
    this.touch();
    return this.game.getState();
  }

  /**
   * Auto-tick: advance game time based on real-world elapsed time and game speed.
   * Called automatically when status is polled.
   */
  tickAuto(): void {
    const now = Date.now();
    const elapsedMs = now - this.lastTickTime;
    const elapsedSeconds = elapsedMs / 1000;

    const state = this.game.getState();
    const speed = state.speed;
    const multiplier = SPEED_MULTIPLIERS[speed] ?? 0;

    console.log(`[tickAuto] speed=${speed}, multiplier=${multiplier}, elapsed=${elapsedSeconds.toFixed(1)}s, gameTime=${state.time}`);

    if (multiplier === 0) {
      // Paused - just update tick time to prevent accumulation
      this.lastTickTime = now;
      return;
    }

    // Calculate game minutes to advance
    const gameMinutes = elapsedSeconds * multiplier;
    const gameHours = Math.floor(gameMinutes / 60);

    console.log(`[tickAuto] gameMinutes=${gameMinutes.toFixed(1)}, gameHours=${gameHours}`);

    if (gameHours > 0) {
      // Cap to prevent massive time jumps (e.g., if browser tab was backgrounded)
      const hoursToAdvance = Math.min(gameHours, MAX_TICK_HOURS);
      console.log(`[tickAuto] Advancing ${hoursToAdvance} hours`);
      this.game.advanceTime(hoursToAdvance);
      this.updateMetadata();

      // Only consume the time for the hours we advanced, preserve remainder
      const minutesConsumed = hoursToAdvance * 60;
      const secondsConsumed = minutesConsumed / multiplier;
      const msConsumed = secondsConsumed * 1000;
      this.lastTickTime += msConsumed;
    }
    // If no hours advanced, don't update lastTickTime - accumulate the partial time
  }

  /** Get a summary of the current game status */
  getStatus(): GameStatusSummary {
    this.tickAuto(); // Auto-advance time based on speed
    this.touch();
    const state = this.game.getState();
    const ship = this.game.getShip();
    const shipClass = ship ? state.shipClasses[ship.classId] : null;
    const location = ship?.locationId ? state.locations[ship.locationId] : null;
    // Get effective stats with upgrades applied
    const effectiveStats = this.game.getEffectiveShipStats();

    // Build cargo items with names
    const cargoItems = ship?.cargo.items.map(item => {
      const commodity = state.commodities[item.commodityId];
      const purchaseLoc = state.locations[item.purchaseLocation];
      return {
        commodityId: item.commodityId,
        name: commodity?.name ?? item.commodityId,
        quantity: item.quantity,
        purchasePrice: item.purchasePrice,
        purchaseLocation: purchaseLoc?.name ?? item.purchaseLocation,
      };
    }) ?? [];

    // Build crew members with details
    const crewMembers = ship?.crew.map(crewId => {
      const member = state.player.crew.find(c => c.id === crewId);
      return {
        id: crewId,
        name: member?.name ?? 'Unknown',
        role: member?.role ?? 'general',
        skill: member?.skill ?? 1,
        loyalty: member?.loyalty ?? 50,
        wage: member?.wage ?? 0,
      };
    }) ?? [];

    // Build travel info if in transit
    let travel = null;
    if (ship?.travelRoute) {
      const fromLoc = state.locations[ship.travelRoute.from];
      const toLoc = state.locations[ship.travelRoute.to];
      const totalDuration = ship.travelRoute.arrivesAt - ship.travelRoute.departedAt;
      const elapsed = state.time - ship.travelRoute.departedAt;
      const progress = Math.min(100, Math.max(0, (elapsed / totalDuration) * 100));

      travel = {
        from: fromLoc?.name ?? ship.travelRoute.from,
        to: toLoc?.name ?? ship.travelRoute.to,
        departedAt: ship.travelRoute.departedAt,
        arrivesAt: ship.travelRoute.arrivesAt,
        progress,
      };
    }

    return {
      sessionId: this.id,
      time: this.game.getFormattedTime(),
      timeRaw: state.time,
      speed: state.speed,
      credits: state.player.credits,
      ship: ship && shipClass ? {
        name: ship.name,
        class: shipClass.name,
        location: location?.name ?? null,
        docked: ship.docked,
        inTransit: !!ship.travelRoute,
        fuel: ship.fuel,
        maxFuel: effectiveStats.fuelCapacity,
        hull: ship.hull,
        maxHull: effectiveStats.hullPoints,
        cargo: ship.cargo.used,
        maxCargo: effectiveStats.cargoCapacity,
        cargoItems,
        crew: ship.crew.length,
        maxCrew: shipClass.crewMax,
        crewMembers,
        travel,
      } : null,
    };
  }

  /** Get market info at current or specified location */
  getMarket(locationId?: string): MarketInfo | null {
    this.touch();
    const state = this.game.getState();
    const locId = locationId ?? this.game.getShip()?.locationId;

    if (!locId || !state.locations[locId]) {
      return null;
    }

    const location = state.locations[locId];
    const marketPrices = state.markets.prices[locId];
    const cargo = this.game.getShip()?.cargo.items ?? [];

    const prices: MarketInfo['prices'] = {};
    for (const [comId, price] of Object.entries(marketPrices)) {
      const commodity = state.commodities[comId];
      const inCargo = cargo.find(c => c.commodityId === comId);
      prices[comId] = {
        commodityId: comId,
        name: commodity.name,
        price,
        illegal: commodity.illegal,
        inCargo: inCargo?.quantity,
      };
    }

    return {
      locationId: locId,
      locationName: location.name,
      prices,
    };
  }

  /** Get available routes from current location */
  getRoutes(): RouteInfo[] {
    this.touch();
    const state = this.game.getState();
    const ship = this.game.getShip();

    if (!ship?.locationId) {
      return [];
    }

    const routes = this.game.getAvailableRoutes();
    const shipClass = state.shipClasses[ship.classId];

    return routes.map(route => {
      const destId = route.from === ship.locationId ? route.to : route.from;
      const dest = state.locations[destId];
      const travelHours = Math.round(route.baseHours / shipClass.speed);

      return {
        destinationId: destId,
        destinationName: dest.name,
        description: dest.description,
        hours: travelHours,
        fuelCost: route.fuelCost,
        hazardLevel: route.hazardLevel,
        canAffordFuel: ship.fuel >= route.fuelCost,
      };
    });
  }

  /** Get recent log entries */
  getLog(count: number = 20): LogEntry[] {
    this.touch();
    return this.game.getLog(count);
  }

  /** Serialize the game for persistence */
  serialize(): string {
    return this.game.serialize();
  }

  /** Get session metadata */
  getMetadata(): SessionMetadata {
    return { ...this.metadata };
  }

  /** Get map data for star map visualization */
  getMapData(): MapData {
    this.touch();
    const state = this.game.getState();
    const ship = this.game.getShip();

    // Build systems
    const systems: SystemMapInfo[] = Object.values(state.systems).map(sys => ({
      id: sys.id,
      name: sys.name,
      description: sys.description,
      locationIds: sys.locations,
    }));

    // Build locations
    const locations: LocationMapInfo[] = Object.values(state.locations).map(loc => ({
      id: loc.id,
      name: loc.name,
      systemId: loc.systemId,
      type: loc.type,
      coordinates: loc.coordinates,
      population: loc.population,
      techLevel: loc.techLevel,
      lawLevel: loc.lawLevel,
      description: loc.description,
      dominantFaction: loc.dominantFaction,
      fuelAvailable: loc.fuelAvailable,
      repairAvailable: loc.repairAvailable,
    }));

    // Build routes
    const routes: RouteMapInfo[] = state.routes.map(route => ({
      from: route.from,
      to: route.to,
      baseHours: route.baseHours,
      fuelCost: route.fuelCost,
      hazardLevel: route.hazardLevel,
    }));

    return {
      systems,
      locations,
      routes,
      currentLocationId: ship?.locationId ?? null,
      shipInTransit: !!ship?.travelRoute,
    };
  }

  /** Update last accessed timestamp */
  private touch(): void {
    this.metadata.lastAccessedAt = new Date().toISOString();
  }

  /** Update metadata from current game state */
  private updateMetadata(): void {
    const state = this.game.getState();
    this.metadata.gameTime = state.time;
    this.metadata.credits = state.player.credits;
  }
}
