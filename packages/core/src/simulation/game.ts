/**
 * Main Game class - the heart of Free Trader
 *
 * Manages game state, processes commands, runs simulation.
 */

import type {
  GameState,
  GameSpeed,
  GameTime,
  Command,
  CommandResult,
  RandomSeed,
  Ship,
  ShipId,
  CrewMember,
  CrewId,
  CrewRole,
  LocationId,
  CommodityId,
  MarketState,
  LogEntry,
  PlayerCompany,
} from '../types.js';

import { SeededRandom } from '../utils/random.js';
import {
  DEFAULT_COMMODITIES,
  DEFAULT_SYSTEMS,
  DEFAULT_LOCATIONS,
  DEFAULT_ROUTES,
  DEFAULT_FACTIONS,
  DEFAULT_SHIP_CLASSES,
  DEFAULT_EXCHANGE_RATES,
  DEFAULT_STARTING_REPUTATION,
  STARTING_CREDITS,
  FUEL_PRICE,
  REPAIR_COST_PER_HP,
  CREW_WAGES,
} from '../data/loader.js';

const GAME_VERSION = '0.1.0';

// ============================================================================
// GAME CLASS
// ============================================================================

export class Game {
  private state: GameState;
  private rng: SeededRandom;

  constructor(seed?: RandomSeed) {
    const actualSeed = seed ?? Math.floor(Math.random() * 2147483647);
    this.rng = new SeededRandom(actualSeed);
    this.state = this.createInitialState(actualSeed);
  }

  // --------------------------------------------------------------------------
  // STATE INITIALIZATION
  // --------------------------------------------------------------------------

  private createInitialState(seed: RandomSeed): GameState {
    const commodities = Object.fromEntries(
      DEFAULT_COMMODITIES.map((c) => [c.id, c])
    );
    const systems = Object.fromEntries(
      DEFAULT_SYSTEMS.map((s) => [s.id, s])
    );
    const locations = Object.fromEntries(
      DEFAULT_LOCATIONS.map((l) => [l.id, l])
    );
    const factions = Object.fromEntries(
      DEFAULT_FACTIONS.map((f) => [f.id, f])
    );
    const shipClasses = Object.fromEntries(
      DEFAULT_SHIP_CLASSES.map((s) => [s.id, s])
    );

    // Initialize markets with randomized prices
    const markets = this.initializeMarkets(locations, commodities);

    // Create player with starting credits
    const player = this.createStartingPlayer();

    return {
      version: GAME_VERSION,
      seed,
      createdAt: new Date(),
      time: 0,
      speed: 1,
      paused: true,
      systems,
      locations,
      routes: DEFAULT_ROUTES,
      factions,
      commodities,
      shipClasses,
      markets,
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      npcShips: {},
      player,
      playerShip: null, // Player needs to buy a ship
      activeEvents: [],
      eventHistory: [],
      log: [
        {
          time: 0,
          type: 'system',
          message: 'Welcome to Free Trader. You have 10,000 CGC. Buy a ship to begin.',
        },
      ],
    };
  }

  private createStartingPlayer(): PlayerCompany {
    return {
      name: 'New Trader',
      credits: STARTING_CREDITS,
      ships: [],
      crew: [],
      reputation: [...DEFAULT_STARTING_REPUTATION],
      employedAs: undefined,
      stats: {
        totalProfits: 0,
        totalLosses: 0,
        tradesCompleted: 0,
        distanceTraveled: 0,
        crewHired: 0,
        crewFired: 0,
        shipsBought: 0,
        shipsSold: 0,
        timesGoneBankrupt: 0,
      },
    };
  }

  private initializeMarkets(
    locations: Record<LocationId, typeof DEFAULT_LOCATIONS[0]>,
    commodities: Record<CommodityId, typeof DEFAULT_COMMODITIES[0]>
  ): MarketState {
    const prices: Record<LocationId, Record<CommodityId, number>> = {};
    const supply: Record<LocationId, Record<CommodityId, number>> = {};
    const demand: Record<LocationId, Record<CommodityId, number>> = {};

    for (const locId of Object.keys(locations)) {
      const location = locations[locId];
      prices[locId] = {};
      supply[locId] = {};
      demand[locId] = {};

      for (const comId of Object.keys(commodities)) {
        const commodity = commodities[comId];
        const mods = location.marketModifiers;

        // Base price with some randomness
        let price = commodity.basePrice;
        let supplyLevel = 0.5;
        let demandLevel = 0.5;

        // Exports: higher supply, lower price
        if (mods.exports.includes(comId)) {
          supplyLevel = 0.7 + this.rng.float(0, 0.2);
          demandLevel = 0.3 + this.rng.float(0, 0.2);
          price *= 0.6 + this.rng.float(0, 0.2);
        }

        // Imports: lower supply, higher price
        if (mods.imports.includes(comId)) {
          supplyLevel = 0.2 + this.rng.float(0, 0.2);
          demandLevel = 0.7 + this.rng.float(0, 0.2);
          price *= 1.2 + this.rng.float(0, 0.3);
        }

        // Apply volatility
        const volatilityFactor = 1 + (this.rng.float(-1, 1) * mods.volatility * 0.2);
        price *= volatilityFactor;

        // Contraband is more expensive at high-law locations
        if (commodity.illegal && location.lawLevel >= 4) {
          price *= 1.5;
        }

        prices[locId][comId] = Math.round(price);
        supply[locId][comId] = supplyLevel;
        demand[locId][comId] = demandLevel;
      }
    }

    return { prices, supply, demand, lastUpdate: 0 };
  }

  // --------------------------------------------------------------------------
  // COMMAND PROCESSING
  // --------------------------------------------------------------------------

  executeCommand(command: Command): CommandResult {
    switch (command.type) {
      case 'buy':
        return this.cmdBuy(command.commodity, command.quantity);
      case 'sell':
        return this.cmdSell(command.commodity, command.quantity);
      case 'travel':
        return this.cmdTravel(command.destination);
      case 'dock':
        return this.cmdDock();
      case 'undock':
        return this.cmdUndock();
      case 'refuel':
        return this.cmdRefuel(command.amount);
      case 'repair':
        return this.cmdRepair();
      case 'hire':
        return this.cmdHire(command.role, command.name);
      case 'fire':
        return this.cmdFire(command.crewId);
      case 'buy_ship':
        return this.cmdBuyShip(command.classId, command.name);
      case 'sell_ship':
        return this.cmdSellShip(command.shipId);
      case 'wait':
        return this.cmdWait(command.hours);
      case 'set_speed':
        return this.cmdSetSpeed(command.speed);
      case 'pause':
        return this.cmdPause();
      case 'resume':
        return this.cmdResume();
      default:
        return { success: false, message: 'Unknown command', error: 'UNKNOWN_COMMAND' };
    }
  }

  // --------------------------------------------------------------------------
  // TRADING COMMANDS
  // --------------------------------------------------------------------------

  private cmdBuy(commodityId: CommodityId, quantity: number): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to trade.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to trade.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const commodity = this.state.commodities[commodityId];
    if (!commodity) {
      return { success: false, message: `Unknown commodity: ${commodityId}`, error: 'UNKNOWN_COMMODITY' };
    }

    const price = this.state.markets.prices[locationId][commodityId];
    const totalCost = price * quantity;
    const volumeNeeded = commodity.volumePerUnit * quantity;

    // Check funds
    if (totalCost > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${totalCost} CGC, have ${this.state.player.credits} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    // Check cargo space
    const cargo = this.state.playerShip.cargo;
    const availableSpace = cargo.capacity - cargo.used;
    if (volumeNeeded > availableSpace) {
      return { success: false, message: `Insufficient cargo space. Need ${volumeNeeded}, have ${availableSpace}.`, error: 'INSUFFICIENT_SPACE' };
    }

    // Execute purchase
    this.state.player.credits -= totalCost;
    cargo.used += volumeNeeded;

    // Add to cargo (stack with existing)
    const existingItem = cargo.items.find((i) => i.commodityId === commodityId);
    if (existingItem) {
      // Average purchase price
      const totalQty = existingItem.quantity + quantity;
      existingItem.purchasePrice =
        (existingItem.purchasePrice * existingItem.quantity + price * quantity) / totalQty;
      existingItem.quantity = totalQty;
    } else {
      cargo.items.push({
        commodityId,
        quantity,
        purchasePrice: price,
        purchaseLocation: locationId,
      });
    }

    const log: LogEntry = {
      time: this.state.time,
      type: 'trade',
      message: `Bought ${quantity} ${commodity.name} for ${totalCost} CGC (${price} each)`,
      details: { commodityId, quantity, price, totalCost, locationId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Bought ${quantity} ${commodity.name} for ${totalCost} CGC.`,
      logs: [log],
    };
  }

  private cmdSell(commodityId: CommodityId, quantity: number): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to trade.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to trade.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const commodity = this.state.commodities[commodityId];
    if (!commodity) {
      return { success: false, message: `Unknown commodity: ${commodityId}`, error: 'UNKNOWN_COMMODITY' };
    }

    const cargo = this.state.playerShip.cargo;
    const cargoItem = cargo.items.find((i) => i.commodityId === commodityId);
    if (!cargoItem || cargoItem.quantity < quantity) {
      const have = cargoItem?.quantity ?? 0;
      return { success: false, message: `Insufficient cargo. Have ${have}, want to sell ${quantity}.`, error: 'INSUFFICIENT_CARGO' };
    }

    const price = this.state.markets.prices[locationId][commodityId];
    const totalRevenue = price * quantity;
    const volumeReleased = commodity.volumePerUnit * quantity;

    // Calculate profit
    const costBasis = cargoItem.purchasePrice * quantity;
    const profit = totalRevenue - costBasis;

    // Execute sale
    this.state.player.credits += totalRevenue;
    cargo.used -= volumeReleased;
    cargoItem.quantity -= quantity;

    if (cargoItem.quantity === 0) {
      cargo.items = cargo.items.filter((i) => i.commodityId !== commodityId);
    }

    // Update stats
    if (profit > 0) {
      this.state.player.stats.totalProfits += profit;
    } else {
      this.state.player.stats.totalLosses += Math.abs(profit);
    }
    this.state.player.stats.tradesCompleted++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'trade',
      message: `Sold ${quantity} ${commodity.name} for ${totalRevenue} CGC (${profit >= 0 ? '+' : ''}${profit} profit)`,
      details: { commodityId, quantity, price, totalRevenue, profit, locationId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Sold ${quantity} ${commodity.name} for ${totalRevenue} CGC. Profit: ${profit >= 0 ? '+' : ''}${profit} CGC.`,
      logs: [log],
    };
  }

  // --------------------------------------------------------------------------
  // NAVIGATION COMMANDS
  // --------------------------------------------------------------------------

  private cmdTravel(destinationId: LocationId): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to travel.', error: 'NO_SHIP' };
    }
    if (this.state.playerShip.docked) {
      return { success: false, message: 'Undock before traveling.', error: 'STILL_DOCKED' };
    }
    if (this.state.playerShip.travelRoute) {
      return { success: false, message: 'Already in transit.', error: 'IN_TRANSIT' };
    }

    const currentLocation = this.state.playerShip.locationId;
    if (!currentLocation) {
      return { success: false, message: 'Location unknown.', error: 'NO_LOCATION' };
    }

    const destination = this.state.locations[destinationId];
    if (!destination) {
      return { success: false, message: `Unknown destination: ${destinationId}`, error: 'UNKNOWN_DESTINATION' };
    }

    // Find route
    const route = this.findRoute(currentLocation, destinationId);
    if (!route) {
      return { success: false, message: `No route from ${currentLocation} to ${destinationId}`, error: 'NO_ROUTE' };
    }

    // Check fuel
    if (this.state.playerShip.fuel < route.fuelCost) {
      return { success: false, message: `Insufficient fuel. Need ${route.fuelCost}, have ${this.state.playerShip.fuel}.`, error: 'INSUFFICIENT_FUEL' };
    }

    // Check crew
    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    if (this.state.playerShip.crew.length < shipClass.crewMin) {
      return { success: false, message: `Need at least ${shipClass.crewMin} crew to travel.`, error: 'INSUFFICIENT_CREW' };
    }

    // Calculate travel time (modified by ship speed)
    const travelHours = Math.round(route.baseHours / shipClass.speed);

    // Consume fuel and start travel
    this.state.playerShip.fuel -= route.fuelCost;
    this.state.playerShip.travelRoute = {
      from: currentLocation,
      to: destinationId,
      departedAt: this.state.time,
      arrivesAt: this.state.time + travelHours,
    };
    this.state.playerShip.locationId = null;

    const log: LogEntry = {
      time: this.state.time,
      type: 'travel',
      message: `Departed for ${destination.name}. ETA: ${travelHours} hours.`,
      details: { from: currentLocation, to: destinationId, travelHours, fuelUsed: route.fuelCost },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Departing for ${destination.name}. Arrival in ${travelHours} hours.`,
      logs: [log],
    };
  }

  private findRoute(from: LocationId, to: LocationId): typeof DEFAULT_ROUTES[0] | undefined {
    return this.state.routes.find(
      (r) => (r.from === from && r.to === to) || (r.from === to && r.to === from)
    );
  }

  private cmdDock(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship.', error: 'NO_SHIP' };
    }
    if (this.state.playerShip.docked) {
      return { success: false, message: 'Already docked.', error: 'ALREADY_DOCKED' };
    }
    if (this.state.playerShip.travelRoute) {
      return { success: false, message: 'Still in transit.', error: 'IN_TRANSIT' };
    }
    if (!this.state.playerShip.locationId) {
      return { success: false, message: 'No location to dock at.', error: 'NO_LOCATION' };
    }

    const location = this.state.locations[this.state.playerShip.locationId];
    this.state.playerShip.docked = true;

    const log: LogEntry = {
      time: this.state.time,
      type: 'travel',
      message: `Docked at ${location.name}. Docking fee: ${location.dockingFee} CGC/day.`,
    };
    this.state.log.push(log);

    return { success: true, message: `Docked at ${location.name}.`, logs: [log] };
  }

  private cmdUndock(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'Not docked.', error: 'NOT_DOCKED' };
    }

    this.state.playerShip.docked = false;

    const log: LogEntry = {
      time: this.state.time,
      type: 'travel',
      message: 'Undocked and ready for departure.',
    };
    this.state.log.push(log);

    return { success: true, message: 'Undocked.', logs: [log] };
  }

  private cmdRefuel(amount: number): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'Must be docked to refuel.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];
    if (!location.fuelAvailable) {
      return { success: false, message: 'No fuel available at this location.', error: 'NO_FUEL_AVAILABLE' };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    const maxFuel = shipClass.fuelCapacity - this.state.playerShip.fuel;
    const actualAmount = Math.min(amount, maxFuel);
    const cost = actualAmount * FUEL_PRICE;

    if (cost > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${cost} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    this.state.player.credits -= cost;
    this.state.playerShip.fuel += actualAmount;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Refueled ${actualAmount} units for ${cost} CGC.`,
    };
    this.state.log.push(log);

    return { success: true, message: `Refueled ${actualAmount} units for ${cost} CGC.`, logs: [log] };
  }

  private cmdRepair(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'Must be docked to repair.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];
    if (!location.repairAvailable) {
      return { success: false, message: 'No repair facilities at this location.', error: 'NO_REPAIRS_AVAILABLE' };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    const damage = shipClass.hullPoints - this.state.playerShip.hull;
    if (damage === 0) {
      return { success: false, message: 'Ship is already fully repaired.', error: 'NO_DAMAGE' };
    }

    const cost = damage * REPAIR_COST_PER_HP;
    if (cost > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${cost} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    this.state.player.credits -= cost;
    this.state.playerShip.hull = shipClass.hullPoints;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Repaired ${damage} hull damage for ${cost} CGC.`,
    };
    this.state.log.push(log);

    return { success: true, message: `Repaired ${damage} hull damage for ${cost} CGC.`, logs: [log] };
  }

  // --------------------------------------------------------------------------
  // SHIP COMMANDS
  // --------------------------------------------------------------------------

  private cmdBuyShip(classId: string, name: string): CommandResult {
    const shipClass = this.state.shipClasses[classId];
    if (!shipClass) {
      return { success: false, message: `Unknown ship class: ${classId}`, error: 'UNKNOWN_CLASS' };
    }

    if (shipClass.basePrice > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${shipClass.basePrice} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    // Must be at a location with repairs (shipyard proxy)
    let startLocation: LocationId;
    if (this.state.playerShip?.locationId) {
      const loc = this.state.locations[this.state.playerShip.locationId];
      if (!loc.repairAvailable) {
        return { success: false, message: 'Must be at a shipyard (repair facility) to buy ships.', error: 'NO_SHIPYARD' };
      }
      startLocation = this.state.playerShip.locationId;
    } else {
      // New player starting - default to Port Nusantara
      startLocation = 'port_nusantara';
    }

    // Create the ship
    const shipId = `ship_${Date.now()}_${this.rng.int(1000, 9999)}`;
    const newShip: Ship = {
      id: shipId,
      name: name || `${shipClass.name} ${shipId.slice(-4)}`,
      classId,
      ownerId: 'player',
      hull: shipClass.hullPoints,
      fuel: shipClass.fuelCapacity, // Full tank
      cargo: {
        capacity: shipClass.cargoCapacity,
        used: 0,
        items: [],
      },
      crew: [],
      locationId: startLocation,
      docked: true,
      travelRoute: undefined,
    };

    // Pay and add ship
    this.state.player.credits -= shipClass.basePrice;
    this.state.player.ships.push(shipId);
    this.state.player.stats.shipsBought++;

    // If player has no active ship, make this one active
    if (!this.state.playerShip) {
      this.state.playerShip = newShip;
    } else {
      this.state.npcShips[shipId] = newShip; // Store as fleet ship for now
    }

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Purchased ${newShip.name} (${shipClass.name}) for ${shipClass.basePrice} CGC.`,
      details: { shipId, classId, cost: shipClass.basePrice },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Purchased ${newShip.name}! Ready for trading.`,
      logs: [log],
    };
  }

  private cmdSellShip(shipId: ShipId): CommandResult {
    // For now, can only sell the active ship
    if (!this.state.playerShip || this.state.playerShip.id !== shipId) {
      return { success: false, message: 'Can only sell your active ship.', error: 'INVALID_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'Must be docked to sell ship.', error: 'NOT_DOCKED' };
    }
    if (this.state.playerShip.cargo.used > 0) {
      return { success: false, message: 'Must empty cargo before selling.', error: 'CARGO_NOT_EMPTY' };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    const salePrice = Math.floor(shipClass.basePrice * 0.5); // 50% resale

    this.state.player.credits += salePrice;
    this.state.player.ships = this.state.player.ships.filter((id) => id !== shipId);
    this.state.player.stats.shipsSold++;
    this.state.playerShip = null;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Sold ship for ${salePrice} CGC.`,
    };
    this.state.log.push(log);

    return { success: true, message: `Ship sold for ${salePrice} CGC.`, logs: [log] };
  }

  // --------------------------------------------------------------------------
  // CREW COMMANDS
  // --------------------------------------------------------------------------

  private cmdHire(role: CrewRole, name?: string): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to hire crew.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'Must be docked to hire crew.', error: 'NOT_DOCKED' };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    if (this.state.playerShip.crew.length >= shipClass.crewMax) {
      return { success: false, message: 'Ship is at maximum crew capacity.', error: 'CREW_FULL' };
    }

    const wage = CREW_WAGES[role] ?? CREW_WAGES['general'];
    const crewId = `crew_${Date.now()}_${this.rng.int(1000, 9999)}`;
    const crewName = name || this.generateCrewName();

    const newCrew: CrewMember = {
      id: crewId,
      name: crewName,
      role,
      skill: this.rng.int(1, 3), // Random starting skill
      loyalty: 50 + this.rng.int(0, 30),
      wage,
      hiredAt: this.state.time,
    };

    this.state.player.crew.push(newCrew);
    this.state.playerShip.crew.push(crewId);
    this.state.player.stats.crewHired++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'crew',
      message: `Hired ${crewName} as ${role}. Wage: ${wage} CGC/day.`,
    };
    this.state.log.push(log);

    return { success: true, message: `Hired ${crewName} as ${role}.`, logs: [log] };
  }

  private generateCrewName(): string {
    // Mix of names appropriate for the setting
    const firstNames = [
      'Amir', 'Siti', 'Wei', 'Priya', 'Omar', 'Mei', 'Hassan', 'Lakshmi',
      'Chen', 'Fatima', 'Raj', 'Yuki', 'Ali', 'Nadia', 'Jin', 'Ananya',
    ];
    const lastNames = [
      'Rahman', 'Wong', 'Khan', 'Patel', 'Tanaka', 'Osman', 'Liu', 'Kumar',
      'Abbas', 'Chandra', 'Yamamoto', 'Malik', 'Sharma', 'Zhang', 'Nakamura',
    ];
    return `${this.rng.pick(firstNames)} ${this.rng.pick(lastNames)}`;
  }

  private cmdFire(crewId: CrewId): CommandResult {
    const crewIndex = this.state.player.crew.findIndex((c) => c.id === crewId);
    if (crewIndex === -1) {
      return { success: false, message: 'Crew member not found.', error: 'CREW_NOT_FOUND' };
    }

    const crew = this.state.player.crew[crewIndex];
    this.state.player.crew.splice(crewIndex, 1);

    if (this.state.playerShip) {
      this.state.playerShip.crew = this.state.playerShip.crew.filter((id) => id !== crewId);
    }

    this.state.player.stats.crewFired++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'crew',
      message: `${crew.name} has been dismissed.`,
    };
    this.state.log.push(log);

    return { success: true, message: `${crew.name} dismissed.`, logs: [log] };
  }

  // --------------------------------------------------------------------------
  // TIME COMMANDS
  // --------------------------------------------------------------------------

  private cmdWait(hours: number): CommandResult {
    if (hours <= 0 || hours > 720) { // Max 30 days
      return { success: false, message: 'Wait time must be between 1 and 720 hours.', error: 'INVALID_HOURS' };
    }

    this.advanceTime(hours);

    return { success: true, message: `Waited ${hours} hours. Time is now ${this.formatTime(this.state.time)}.` };
  }

  private cmdSetSpeed(speed: GameSpeed): CommandResult {
    this.state.speed = speed;
    return { success: true, message: `Game speed set to ${speed}.` };
  }

  private cmdPause(): CommandResult {
    this.state.paused = true;
    return { success: true, message: 'Game paused.' };
  }

  private cmdResume(): CommandResult {
    this.state.paused = false;
    return { success: true, message: 'Game resumed.' };
  }

  // --------------------------------------------------------------------------
  // TIME ADVANCEMENT (SIMULATION)
  // --------------------------------------------------------------------------

  advanceTime(hours: number): void {
    for (let h = 0; h < hours; h++) {
      this.state.time++;
      this.tickHour();
    }
  }

  private tickHour(): void {
    // Check travel completion
    if (this.state.playerShip?.travelRoute) {
      if (this.state.time >= this.state.playerShip.travelRoute.arrivesAt) {
        this.completeTravel();
      }
    }

    // Daily expenses (every 24 hours)
    if (this.state.time % 24 === 0) {
      this.processDaily();
    }

    // Market fluctuations (every 168 hours = 1 week)
    if (this.state.time % 168 === 0) {
      this.updateMarkets();
    }
  }

  private completeTravel(): void {
    if (!this.state.playerShip?.travelRoute) return;

    const destination = this.state.playerShip.travelRoute.to;
    const travelHours = this.state.playerShip.travelRoute.arrivesAt - this.state.playerShip.travelRoute.departedAt;

    this.state.playerShip.locationId = destination;
    this.state.playerShip.travelRoute = undefined;
    this.state.player.stats.distanceTraveled += travelHours;

    const location = this.state.locations[destination];
    const log: LogEntry = {
      time: this.state.time,
      type: 'travel',
      message: `Arrived at ${location.name}.`,
    };
    this.state.log.push(log);
  }

  private processDaily(): void {
    // Crew wages
    let totalWages = 0;
    for (const crew of this.state.player.crew) {
      totalWages += crew.wage;
    }

    // Docking fees
    let dockingFees = 0;
    if (this.state.playerShip?.docked && this.state.playerShip.locationId) {
      const location = this.state.locations[this.state.playerShip.locationId];
      dockingFees = location.dockingFee;
    }

    // Ship maintenance
    let maintenance = 0;
    if (this.state.playerShip) {
      const shipClass = this.state.shipClasses[this.state.playerShip.classId];
      maintenance = shipClass.maintenanceCost;
    }

    const totalExpenses = totalWages + dockingFees + maintenance;
    if (totalExpenses > 0) {
      this.state.player.credits -= totalExpenses;

      const log: LogEntry = {
        time: this.state.time,
        type: 'finance',
        message: `Daily expenses: ${totalExpenses} CGC (wages: ${totalWages}, docking: ${dockingFees}, maintenance: ${maintenance})`,
        details: { totalWages, dockingFees, maintenance },
      };
      this.state.log.push(log);

      // Check bankruptcy
      if (this.state.player.credits < 0) {
        this.handleBankruptcy();
      }
    }
  }

  private handleBankruptcy(): void {
    this.state.player.credits = 0;
    this.state.player.stats.timesGoneBankrupt++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: 'You have gone bankrupt! You must sell your ship and start over, or work as crew.',
    };
    this.state.log.push(log);

    // TODO: Implement full bankruptcy mechanics (work as crew)
  }

  private updateMarkets(): void {
    // Fluctuate prices based on supply/demand
    for (const locId of Object.keys(this.state.markets.prices)) {
      for (const comId of Object.keys(this.state.markets.prices[locId])) {
        const commodity = this.state.commodities[comId];
        const location = this.state.locations[locId];

        // Random walk with mean reversion
        const currentPrice = this.state.markets.prices[locId][comId];
        const basePrice = commodity.basePrice;
        const volatility = location.marketModifiers.volatility;

        // Calculate target price based on exports/imports
        let targetPrice = basePrice;
        if (location.marketModifiers.exports.includes(comId)) {
          targetPrice *= 0.7;
        }
        if (location.marketModifiers.imports.includes(comId)) {
          targetPrice *= 1.3;
        }

        // Move toward target with noise
        const diff = targetPrice - currentPrice;
        const change = diff * 0.1 + this.rng.normal(0, basePrice * 0.05 * volatility);
        const newPrice = Math.max(1, Math.round(currentPrice + change));

        this.state.markets.prices[locId][comId] = newPrice;
      }
    }

    this.state.markets.lastUpdate = this.state.time;
  }

  // --------------------------------------------------------------------------
  // UTILITIES
  // --------------------------------------------------------------------------

  private formatTime(hours: GameTime): string {
    const days = Math.floor(hours / 24);
    const h = hours % 24;
    return `Day ${days + 1}, ${h.toString().padStart(2, '0')}:00`;
  }

  // --------------------------------------------------------------------------
  // PUBLIC GETTERS
  // --------------------------------------------------------------------------

  getState(): GameState {
    return this.state;
  }

  getTime(): GameTime {
    return this.state.time;
  }

  getFormattedTime(): string {
    return this.formatTime(this.state.time);
  }

  getPlayer(): PlayerCompany {
    return this.state.player;
  }

  getShip(): Ship | null {
    return this.state.playerShip;
  }

  getLocation(): typeof DEFAULT_LOCATIONS[0] | null {
    if (!this.state.playerShip?.locationId) return null;
    return this.state.locations[this.state.playerShip.locationId];
  }

  getMarketPrices(locationId?: LocationId): Record<CommodityId, number> | null {
    const locId = locationId ?? this.state.playerShip?.locationId;
    if (!locId) return null;
    return this.state.markets.prices[locId];
  }

  getLog(count: number = 10): LogEntry[] {
    return this.state.log.slice(-count);
  }

  getAvailableRoutes(): typeof DEFAULT_ROUTES {
    if (!this.state.playerShip?.locationId) return [];
    const currentLoc = this.state.playerShip.locationId;
    return this.state.routes.filter(
      (r) => r.from === currentLoc || r.to === currentLoc
    );
  }

  // --------------------------------------------------------------------------
  // SERIALIZATION
  // --------------------------------------------------------------------------

  serialize(): string {
    return JSON.stringify({
      ...this.state,
      rngState: this.rng.getState(),
    });
  }

  static deserialize(json: string): Game {
    const data = JSON.parse(json);
    const game = new Game(data.seed);
    game.state = {
      ...data,
      createdAt: new Date(data.createdAt),
    };
    if (data.rngState) {
      game.rng.setState(data.rngState);
    }
    return game;
  }
}
