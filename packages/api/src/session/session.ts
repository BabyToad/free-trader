/**
 * Session wrapper around a Game instance
 * Provides convenience methods and metadata tracking
 */

import { Game, type GameState, type Command, type CommandResult, type LogEntry } from '@free-trader/core';
import type { SessionMetadata, GameStatusSummary, MarketInfo, RouteInfo } from '../types.js';

export class Session {
  readonly id: string;
  private game: Game;
  private metadata: SessionMetadata;

  constructor(id: string, game: Game, name: string) {
    this.id = id;
    this.game = game;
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

  /** Get a summary of the current game status */
  getStatus(): GameStatusSummary {
    this.touch();
    const state = this.game.getState();
    const ship = this.game.getShip();
    const shipClass = ship ? state.shipClasses[ship.classId] : null;
    const location = ship?.locationId ? state.locations[ship.locationId] : null;

    return {
      sessionId: this.id,
      time: this.game.getFormattedTime(),
      timeRaw: state.time,
      credits: state.player.credits,
      ship: ship && shipClass ? {
        name: ship.name,
        class: shipClass.name,
        location: location?.name ?? null,
        docked: ship.docked,
        inTransit: !!ship.travelRoute,
        fuel: ship.fuel,
        maxFuel: shipClass.fuelCapacity,
        cargo: ship.cargo.used,
        maxCargo: shipClass.cargoCapacity,
        crew: ship.crew.length,
        maxCrew: shipClass.crewMax,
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
