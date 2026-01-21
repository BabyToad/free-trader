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
  UpgradeId,
  InstalledUpgrade,
  MarketState,
  LogEntry,
  PlayerCompany,
  GameEvent,
  TradeRouteId,
  FleetShip,
  LoanApplication,
  FinanceState,
} from '../types.js';

import { SeededRandom } from '../utils/random.js';
import {
  DEFAULT_COMMODITIES,
  DEFAULT_SYSTEMS,
  DEFAULT_LOCATIONS,
  DEFAULT_ROUTES,
  DEFAULT_FACTIONS,
  DEFAULT_SHIP_CLASSES,
  DEFAULT_UPGRADES,
  DEFAULT_EXCHANGE_RATES,
  DEFAULT_STARTING_REPUTATION,
  STARTING_CREDITS,
  FUEL_PRICE,
  REPAIR_COST_PER_HP,
  CREW_WAGES,
  HQ_COSTS,
  HQ_UPGRADE_PATH,
  HQ_BENEFITS,
  DEFAULT_LENDERS,
} from '../data/loader.js';
import { checkTriggers, processActiveEvents } from '../events/index.js';
import { tickNPCShips } from './npc.js';
import { tickFleetShips } from './fleet.js';
import {
  generateAllMissions,
  acceptMission,
  abandonMission,
  completeMission,
  tickMissions,
  checkAutoComplete,
} from '../missions/index.js';
import {
  generateWeeklyNews,
  applyNewsEffects,
  tickNewsEffects,
  formatRecentNews,
} from '../news/index.js';
import {
  createInitialCreditProfile,
  recordCreditEvent,
  recordInquiry,
  getScoreBreakdown,
} from '../finance/credit.js';
import {
  evaluateLoanApplication,
  createLoanAccount,
  processLoanPayment,
  getPayoffAmount,
} from '../finance/lending.js';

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
    const upgrades = Object.fromEntries(
      DEFAULT_UPGRADES.map((u) => [u.id, u])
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
      upgrades,
      markets,
      exchangeRates: DEFAULT_EXCHANGE_RATES,
      lenders: Object.fromEntries(DEFAULT_LENDERS.map((l) => [l.id, l])),
      npcShips: {},
      player,
      playerShip: null, // Player needs to buy a ship
      fleetShips: {},
      tradeRoutes: {},
      activeEvents: [],
      eventHistory: [],
      missions: {
        available: {},
        active: [],
        completed: [],
      },
      news: {
        headlines: [],
        activeEffects: [],
        lastGenerated: 0,
      },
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
      reputation: DEFAULT_STARTING_REPUTATION.map(r => ({ ...r })),
      storedUpgrades: [],
      employedAs: undefined,
      finance: this.createStartingFinance(),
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

  private createStartingFinance(): FinanceState {
    return {
      credit: createInitialCreditProfile(0),
      loans: {},
      totalDebt: 0,
      weeklyPayments: 0,
      creditUtilization: 0,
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
      case 'jettison':
        return this.cmdJettison(command.commodity, command.quantity);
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
      case 'respond_event':
        return this.cmdRespondEvent(command.eventId, command.choiceId);
      case 'list_missions':
        return this.cmdListMissions();
      case 'accept_mission':
        return this.cmdAcceptMission(command.missionId);
      case 'abandon_mission':
        return this.cmdAbandonMission(command.missionId);
      case 'complete_mission':
        return this.cmdCompleteMission(command.missionId);
      case 'mission_status':
        return this.cmdMissionStatus();
      case 'news':
        return this.cmdNews(command.count);
      case 'list_upgrades':
        return this.cmdListUpgrades();
      case 'install_upgrade':
        return this.cmdInstallUpgrade(command.upgradeId);
      case 'remove_upgrade':
        return this.cmdRemoveUpgrade(command.upgradeId);
      case 'ship_upgrades':
        return this.cmdShipUpgrades();
      // Headquarters commands (Phase 1)
      case 'establish_hq':
        return this.cmdEstablishHQ();
      case 'upgrade_hq':
        return this.cmdUpgradeHQ();
      case 'switch_ship':
        return this.cmdSwitchShip(command.shipId);
      case 'fleet_status':
        return this.cmdFleetStatus();
      case 'collect_deposits':
        return this.cmdCollectDeposits();
      // Fleet ship commands (Phase 2)
      case 'buy_fleet_ship':
        return this.cmdBuyFleetShip(command.classId, command.name);
      case 'sell_fleet_ship':
        return this.cmdSellFleetShip(command.shipId);
      case 'assign_captain':
        return this.cmdAssignCaptain(command.crewId, command.shipId);
      case 'unassign_captain':
        return this.cmdUnassignCaptain(command.shipId);
      // Trade route commands (Phase 3)
      case 'create_route':
        return this.cmdCreateRoute(command.name);
      case 'add_stop':
        return this.cmdAddStop(command.routeId, command.locationId, command.action, command.commodities);
      case 'assign_route':
        return this.cmdAssignRoute(command.routeId, command.shipId);
      case 'clear_route':
        return this.cmdClearRoute(command.shipId);
      case 'list_routes':
        return this.cmdListRoutes();
      case 'route_status':
        return this.cmdRouteStatus(command.routeId);
      // Finance commands
      case 'credit_report':
        return this.cmdCreditReport();
      case 'list_lenders':
        return this.cmdListLenders();
      case 'list_loans':
        return this.cmdListLoans();
      case 'apply_loan':
        return this.cmdApplyLoan(command.lenderId, command.productId, command.amount, command.termDays, command.collateralId);
      case 'pay_loan':
        return this.cmdPayLoan(command.loanId, command.amount);
      case 'payoff_loan':
        return this.cmdPayoffLoan(command.loanId);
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

    // Apply reputation modifier to price
    const basePrice = this.state.markets.prices[locationId][commodityId];
    const reputationModifier = this.getTradePriceModifier(locationId, false);
    const price = Math.round(basePrice * reputationModifier);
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

    // Gain reputation with the dominant faction (+0.5 rep per 1000 CGC spent)
    const location = this.state.locations[locationId];
    if (location.dominantFaction) {
      const repGain = Math.floor(totalCost / 2000); // +0.5 per 1000 = +1 per 2000
      if (repGain > 0) {
        this.adjustReputation(location.dominantFaction, repGain, true);
      }
    }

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

    // Apply reputation modifier to price (for selling, high rep = better prices)
    const basePrice = this.state.markets.prices[locationId][commodityId];
    const reputationModifier = this.getTradePriceModifier(locationId, true);
    const price = Math.round(basePrice * reputationModifier);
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

    // Gain reputation with the dominant faction (+0.5 rep per 1000 CGC earned)
    const location = this.state.locations[locationId];
    if (location.dominantFaction) {
      const repGain = Math.floor(totalRevenue / 2000); // +0.5 per 1000 = +1 per 2000
      if (repGain > 0) {
        this.adjustReputation(location.dominantFaction, repGain, true);
      }
    }

    return {
      success: true,
      message: `Sold ${quantity} ${commodity.name} for ${totalRevenue} CGC. Profit: ${profit >= 0 ? '+' : ''}${profit} CGC.`,
      logs: [log],
    };
  }

  private cmdJettison(commodityId: CommodityId, quantity: number): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to jettison cargo.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.travelRoute) {
      return { success: false, message: 'You can only jettison cargo during travel.', error: 'NOT_IN_TRANSIT' };
    }

    const commodity = this.state.commodities[commodityId];
    if (!commodity) {
      return { success: false, message: `Unknown commodity: ${commodityId}`, error: 'UNKNOWN_COMMODITY' };
    }

    const cargo = this.state.playerShip.cargo;
    const cargoItem = cargo.items.find((i) => i.commodityId === commodityId);
    if (!cargoItem || cargoItem.quantity < quantity) {
      const have = cargoItem?.quantity ?? 0;
      return { success: false, message: `Insufficient cargo. Have ${have}, want to jettison ${quantity}.`, error: 'INSUFFICIENT_CARGO' };
    }

    // Jettison the cargo
    const volumeReleased = commodity.volumePerUnit * quantity;
    cargo.used -= volumeReleased;
    cargoItem.quantity -= quantity;

    if (cargoItem.quantity === 0) {
      cargo.items = cargo.items.filter((i) => i.commodityId !== commodityId);
    }

    const log: LogEntry = {
      time: this.state.time,
      type: 'trade',
      message: `Jettisoned ${quantity} ${commodity.name} into space`,
      details: { commodityId, quantity, volumeReleased },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Jettisoned ${quantity} ${commodity.name}. ${volumeReleased} cargo space freed.`,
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

    // Check crew
    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    if (this.state.playerShip.crew.length < shipClass.crewMin) {
      return { success: false, message: `Need at least ${shipClass.crewMin} crew to travel.`, error: 'INSUFFICIENT_CREW' };
    }

    // Get effective ship stats (includes upgrades)
    const effectiveStats = this.getEffectiveShipStats();

    // Calculate fuel cost with efficiency
    const effectiveFuelCost = Math.max(1, Math.floor(route.fuelCost * effectiveStats.fuelEfficiency));

    // Check fuel with effective cost
    if (this.state.playerShip.fuel < effectiveFuelCost) {
      return { success: false, message: `Insufficient fuel. Need ${effectiveFuelCost}, have ${this.state.playerShip.fuel}.`, error: 'INSUFFICIENT_FUEL' };
    }

    // Calculate travel time (modified by effective speed)
    const travelHours = Math.round(route.baseHours / effectiveStats.speed);

    // Consume fuel and start travel
    this.state.playerShip.fuel -= effectiveFuelCost;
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
      details: { from: currentLocation, to: destinationId, travelHours, fuelUsed: effectiveFuelCost },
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

    // Check faction access restrictions
    const accessCheck = this.canAccessLocation(this.state.playerShip.locationId);
    if (!accessCheck.allowed) {
      return { success: false, message: accessCheck.reason ?? 'Access denied due to hostile reputation.', error: 'ACCESS_DENIED' };
    }

    const location = this.state.locations[this.state.playerShip.locationId];
    this.state.playerShip.docked = true;

    const log: LogEntry = {
      time: this.state.time,
      type: 'travel',
      message: `Docked at ${location.name}. Docking fee: ${location.dockingFee} CGC/day.`,
    };
    this.state.log.push(log);

    // Check for dock events (inspections, etc.)
    const dockEvents = checkTriggers('dock', this.state, this.rng);
    const eventLogs: LogEntry[] = [log];
    for (const event of dockEvents) {
      this.state.activeEvents.push(event);
      const eventLog: LogEntry = {
        time: this.state.time,
        type: 'event',
        message: `Event: ${event.title}`,
      };
      this.state.log.push(eventLog);
      eventLogs.push(eventLog);
    }

    // Check for mission auto-completion
    const missionLogs = checkAutoComplete(this.state);
    for (const mlog of missionLogs) {
      this.state.log.push(mlog);
      eventLogs.push(mlog);
    }

    return { success: true, message: `Docked at ${location.name}.`, logs: eventLogs };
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

    const effectiveStats = this.getEffectiveShipStats();
    const damage = effectiveStats.hullPoints - this.state.playerShip.hull;
    if (damage === 0) {
      return { success: false, message: 'Ship is already fully repaired.', error: 'NO_DAMAGE' };
    }

    const cost = damage * REPAIR_COST_PER_HP;
    if (cost > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${cost} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    this.state.player.credits -= cost;
    this.state.playerShip.hull = effectiveStats.hullPoints;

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
      upgrades: [],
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
  // EVENT COMMANDS
  // --------------------------------------------------------------------------

  private cmdRespondEvent(eventId: string, choiceId: string): CommandResult {
    // Find the active event
    const eventIndex = this.state.activeEvents.findIndex(e => e.id === eventId);
    if (eventIndex === -1) {
      return { success: false, message: `No active event found with id: ${eventId}`, error: 'EVENT_NOT_FOUND' };
    }

    const event = this.state.activeEvents[eventIndex];
    if (!event.choices || event.choices.length === 0) {
      return { success: false, message: 'This event has no choices.', error: 'NO_CHOICES' };
    }

    // Find the choice
    const choice = event.choices.find(c => c.id === choiceId);
    if (!choice) {
      return { success: false, message: `Invalid choice for this event: ${choiceId}`, error: 'INVALID_CHOICE' };
    }

    // Check requirements for choice
    if (choice.requirements) {
      for (const req of choice.requirements) {
        if (req.type === 'credits' && this.state.player.credits < req.minimum) {
          return { success: false, message: `Insufficient credits. Need ${req.minimum} CGC.`, error: 'INSUFFICIENT_CREDITS' };
        }
        // Add more requirement checks as needed
      }
    }

    const logs: LogEntry[] = [];

    // Apply effects from choice
    for (const effect of choice.effects) {
      if (effect.type === 'credits_change') {
        const amount = typeof effect.value === 'number' ? effect.value : Number(effect.value);
        this.state.player.credits += amount;
        if (this.state.player.credits < 0) this.state.player.credits = 0;
        logs.push({
          time: this.state.time,
          type: 'finance',
          message: amount >= 0 ? `Gained ${amount} CGC` : `Lost ${Math.abs(amount)} CGC`,
        });
      }
      // Handle other effect types as needed
    }

    // Special handling for inspection events
    if (event.id.startsWith('inspection_') && choiceId === 'comply') {
      const inspectionResult = this.handleInspectionComply(event);
      logs.push(...inspectionResult.logs);
    }

    // Remove from active events and add to history
    this.state.activeEvents.splice(eventIndex, 1);
    this.state.eventHistory.push({
      ...event,
      resolvedAt: this.state.time,
      chosenOptionId: choiceId,
    });

    const log: LogEntry = {
      time: this.state.time,
      type: 'event',
      message: `Responded to "${event.title}" with: ${choice.text}`,
    };
    this.state.log.push(log);
    logs.unshift(log);

    return { success: true, message: `Chose: ${choice.text}`, logs };
  }

  /**
   * Handle the outcome of complying with a cargo inspection
   */
  private handleInspectionComply(event: GameEvent): { logs: LogEntry[] } {
    const logs: LogEntry[] = [];

    // Get inspection metadata from event effects
    const metaEffect = event.effects.find(e => e.target === 'inspection');
    if (!metaEffect) {
      // No metadata, just a clean inspection pass
      logs.push({
        time: this.state.time,
        type: 'event',
        message: 'Inspection passed. No contraband found.',
      });
      this.state.log.push(logs[logs.length - 1]);
      return { logs };
    }

    let meta: {
      hasContraband: boolean;
      contrabandItems: string[];
      fineAmount: number;
      lawLevel: number;
      dominantFaction?: string;
    };

    try {
      meta = JSON.parse(String(metaEffect.value));
    } catch {
      // Invalid metadata, assume clean
      logs.push({
        time: this.state.time,
        type: 'event',
        message: 'Inspection passed. No contraband found.',
      });
      this.state.log.push(logs[logs.length - 1]);
      return { logs };
    }

    if (!meta.hasContraband) {
      // No contraband, pass inspection
      logs.push({
        time: this.state.time,
        type: 'event',
        message: 'Inspection passed. No contraband found.',
      });
      this.state.log.push(logs[logs.length - 1]);
      return { logs };
    }

    // Player has contraband! Confiscate it and apply penalties
    const confiscatedItems: string[] = [];

    if (this.state.playerShip) {
      // Remove all contraband from cargo
      for (const itemId of meta.contrabandItems) {
        const cargoIndex = this.state.playerShip.cargo.items.findIndex(
          i => i.commodityId === itemId
        );
        if (cargoIndex !== -1) {
          const item = this.state.playerShip.cargo.items[cargoIndex];
          const commodity = this.state.commodities[itemId];
          const volumeReleased = commodity.volumePerUnit * item.quantity;

          confiscatedItems.push(`${item.quantity} ${commodity.name}`);
          this.state.playerShip.cargo.used -= volumeReleased;
          this.state.playerShip.cargo.items.splice(cargoIndex, 1);
        }
      }
    }

    // Apply fine
    if (meta.fineAmount > 0) {
      this.state.player.credits -= meta.fineAmount;
      if (this.state.player.credits < 0) this.state.player.credits = 0;

      logs.push({
        time: this.state.time,
        type: 'finance',
        message: `Fined ${meta.fineAmount} CGC for smuggling`,
      });
      this.state.log.push(logs[logs.length - 1]);
    }

    // Reduce reputation with dominant faction
    if (meta.dominantFaction) {
      const repLoss = 5 + meta.lawLevel * 2; // 7-15 rep loss based on law level
      this.adjustReputation(meta.dominantFaction, -repLoss, true);

      logs.push({
        time: this.state.time,
        type: 'event',
        message: `Reputation with ${this.state.factions[meta.dominantFaction]?.name ?? meta.dominantFaction} decreased`,
      });
      this.state.log.push(logs[logs.length - 1]);
    }

    // Log confiscation
    logs.push({
      time: this.state.time,
      type: 'event',
      message: `Contraband confiscated: ${confiscatedItems.join(', ')}`,
    });
    this.state.log.push(logs[logs.length - 1]);

    return { logs };
  }

  // --------------------------------------------------------------------------
  // UPGRADE COMMANDS
  // --------------------------------------------------------------------------

  private cmdListUpgrades(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to view upgrades.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to view upgrades.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];
    if (!location.repairAvailable) {
      return { success: false, message: 'No shipyard at this location.', error: 'NO_SHIPYARD' };
    }

    // Get all upgrades the player can see (meets faction requirements)
    const availableUpgrades: string[] = [];
    for (const upgrade of Object.values(this.state.upgrades)) {
      // Check faction requirement
      if (upgrade.factionRequirement) {
        const playerRep = this.state.player.reputation.find(
          r => r.factionId === upgrade.factionRequirement!.factionId
        );
        if (!playerRep || playerRep.reputation < upgrade.factionRequirement.minReputation) {
          continue; // Skip upgrades player doesn't have reputation for
        }
      }

      const effectsDesc = upgrade.effects.map(e => {
        switch (e.type) {
          case 'cargo_capacity': return `+${e.value} cargo`;
          case 'fuel_capacity': return `+${e.value} fuel`;
          case 'fuel_efficiency': return `-${e.value}% fuel use`;
          case 'hull_points': return `+${e.value} hull`;
          case 'speed_modifier': return `+${e.value} speed`;
        }
      }).join(', ');

      availableUpgrades.push(
        `${upgrade.name} (${upgrade.id}): ${upgrade.basePrice} CGC, ${upgrade.slotCost} slot(s) - ${effectsDesc}`
      );
    }

    if (availableUpgrades.length === 0) {
      return { success: true, message: 'No upgrades available at this location.' };
    }

    return {
      success: true,
      message: `Available upgrades:\n${availableUpgrades.join('\n')}`,
    };
  }

  private cmdInstallUpgrade(upgradeId: UpgradeId): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to install upgrades.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to install upgrades.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];
    if (!location.repairAvailable) {
      return { success: false, message: 'No shipyard at this location.', error: 'NO_SHIPYARD' };
    }

    const upgrade = this.state.upgrades[upgradeId];
    if (!upgrade) {
      return { success: false, message: `Unknown upgrade: ${upgradeId}`, error: 'UNKNOWN_UPGRADE' };
    }

    // Check faction requirement
    if (upgrade.factionRequirement) {
      const playerRep = this.state.player.reputation.find(
        r => r.factionId === upgrade.factionRequirement!.factionId
      );
      if (!playerRep || playerRep.reputation < upgrade.factionRequirement.minReputation) {
        const faction = this.state.factions[upgrade.factionRequirement.factionId];
        return {
          success: false,
          message: `Need ${upgrade.factionRequirement.minReputation} reputation with ${faction?.name || upgrade.factionRequirement.factionId}.`,
          error: 'INSUFFICIENT_REPUTATION',
        };
      }
    }

    // Check for stored upgrade first (free installation)
    const storedIndex = this.state.player.storedUpgrades.findIndex(s => s.upgradeId === upgradeId);
    const useStored = storedIndex >= 0;

    // Check funds if not using stored
    if (!useStored && upgrade.basePrice > this.state.player.credits) {
      return { success: false, message: `Insufficient funds. Need ${upgrade.basePrice} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    // Count current stacks of this upgrade
    const currentStacks = this.state.playerShip.upgrades.filter(u => u.upgradeId === upgradeId).length;
    if (currentStacks >= upgrade.maxStack) {
      return { success: false, message: `Maximum ${upgrade.maxStack} of this upgrade can be installed.`, error: 'MAX_STACK_REACHED' };
    }

    // Check upgrade slot availability
    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    const usedSlots = this.state.playerShip.upgrades.reduce((sum, u) => {
      const upg = this.state.upgrades[u.upgradeId];
      return sum + (upg?.slotCost ?? 0);
    }, 0);
    if (usedSlots + upgrade.slotCost > shipClass.upgradeSlots) {
      return { success: false, message: `No upgrade slots available. Have ${shipClass.upgradeSlots - usedSlots}/${shipClass.upgradeSlots}.`, error: 'NO_UPGRADE_SLOTS' };
    }

    // Install the upgrade
    const installedUpgrade: InstalledUpgrade = {
      upgradeId,
      installedAt: this.state.time,
      stackNumber: currentStacks + 1,
    };
    this.state.playerShip.upgrades.push(installedUpgrade);

    // Pay or use stored
    if (useStored) {
      this.state.player.storedUpgrades.splice(storedIndex, 1);
    } else {
      this.state.player.credits -= upgrade.basePrice;
    }

    // Update cargo capacity if needed
    this.updateShipCargoCapacity();

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: useStored
        ? `Installed ${upgrade.name} from storage.`
        : `Installed ${upgrade.name} for ${upgrade.basePrice} CGC.`,
      details: { upgradeId, cost: useStored ? 0 : upgrade.basePrice },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: useStored
        ? `Installed ${upgrade.name} from storage.`
        : `Installed ${upgrade.name} for ${upgrade.basePrice} CGC.`,
      logs: [log],
    };
  }

  private cmdRemoveUpgrade(upgradeId: UpgradeId): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to remove upgrades.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to remove upgrades.', error: 'NOT_DOCKED' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];
    if (!location.repairAvailable) {
      return { success: false, message: 'No shipyard at this location.', error: 'NO_SHIPYARD' };
    }

    const upgrade = this.state.upgrades[upgradeId];
    if (!upgrade) {
      return { success: false, message: `Unknown upgrade: ${upgradeId}`, error: 'UNKNOWN_UPGRADE' };
    }

    // Find the upgrade with highest stack number
    const installedUpgrades = this.state.playerShip.upgrades.filter(u => u.upgradeId === upgradeId);
    if (installedUpgrades.length === 0) {
      return { success: false, message: `Upgrade ${upgrade.name} is not installed.`, error: 'UPGRADE_NOT_INSTALLED' };
    }

    // Remove highest stack number first
    const highestStack = Math.max(...installedUpgrades.map(u => u.stackNumber));
    const indexToRemove = this.state.playerShip.upgrades.findIndex(
      u => u.upgradeId === upgradeId && u.stackNumber === highestStack
    );

    // Calculate removal fee (20% of base price)
    const removalFee = Math.floor(upgrade.basePrice * 0.2);
    if (removalFee > this.state.player.credits) {
      return { success: false, message: `Insufficient funds for removal fee. Need ${removalFee} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    // Remove the upgrade
    this.state.playerShip.upgrades.splice(indexToRemove, 1);
    this.state.player.credits -= removalFee;

    // Add to storage
    this.state.player.storedUpgrades.push({
      upgradeId,
      storedAt: this.state.time,
    });

    // Update cargo capacity if needed
    this.updateShipCargoCapacity();

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Removed ${upgrade.name}. Removal fee: ${removalFee} CGC. Added to storage.`,
      details: { upgradeId, removalFee },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Removed ${upgrade.name}. Removal fee: ${removalFee} CGC.`,
      logs: [log],
    };
  }

  private cmdShipUpgrades(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to view upgrades.', error: 'NO_SHIP' };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    const stats = this.getEffectiveShipStats();
    const usedSlots = this.state.playerShip.upgrades.reduce((sum, u) => {
      const upg = this.state.upgrades[u.upgradeId];
      return sum + (upg?.slotCost ?? 0);
    }, 0);

    if (this.state.playerShip.upgrades.length === 0) {
      return {
        success: true,
        message: `No upgrades installed. ${usedSlots}/${shipClass.upgradeSlots} slots used.\n` +
          `Ship stats: ${stats.cargoCapacity} cargo, ${stats.fuelCapacity} fuel, ${stats.hullPoints} hull, ${stats.speed.toFixed(2)} speed`,
      };
    }

    const upgradeList: string[] = [];
    for (const installed of this.state.playerShip.upgrades) {
      const upgrade = this.state.upgrades[installed.upgradeId];
      if (!upgrade) continue;

      const effectsDesc = upgrade.effects.map(e => {
        const value = e.stackDecrement
          ? e.value - (installed.stackNumber - 1) * e.stackDecrement
          : e.value;
        switch (e.type) {
          case 'cargo_capacity': return `+${value} cargo`;
          case 'fuel_capacity': return `+${value} fuel`;
          case 'fuel_efficiency': return `-${value}% fuel use`;
          case 'hull_points': return `+${value} hull`;
          case 'speed_modifier': return `+${value} speed`;
        }
      }).join(', ');

      upgradeList.push(`- ${upgrade.name}${installed.stackNumber > 1 ? ` (x${installed.stackNumber})` : ''}: ${effectsDesc}`);
    }

    return {
      success: true,
      message: `Installed upgrades (${usedSlots}/${shipClass.upgradeSlots} slots):\n${upgradeList.join('\n')}\n` +
        `Effective stats: ${stats.cargoCapacity} cargo, ${stats.fuelCapacity} fuel, ${stats.hullPoints} hull, ${stats.speed.toFixed(2)} speed`,
    };
  }

  /** Calculate effective ship stats with upgrades applied */
  getEffectiveShipStats(): {
    cargoCapacity: number;
    fuelCapacity: number;
    hullPoints: number;
    speed: number;
    fuelEfficiency: number;
    maintenanceCost: number;
  } {
    if (!this.state.playerShip) {
      return { cargoCapacity: 0, fuelCapacity: 0, hullPoints: 0, speed: 0, fuelEfficiency: 1.0, maintenanceCost: 0 };
    }

    const shipClass = this.state.shipClasses[this.state.playerShip.classId];
    let cargoCapacity = shipClass.cargoCapacity;
    let fuelCapacity = shipClass.fuelCapacity;
    let hullPoints = shipClass.hullPoints;
    let speed = shipClass.speed;
    let fuelEfficiencyReduction = 0;
    let maintenanceCost = shipClass.maintenanceCost;

    for (const installed of this.state.playerShip.upgrades) {
      const upgrade = this.state.upgrades[installed.upgradeId];
      if (!upgrade) continue;

      maintenanceCost += upgrade.maintenanceIncrease;

      for (const effect of upgrade.effects) {
        // Apply diminishing returns if stackDecrement is set
        const value = effect.stackDecrement
          ? effect.value - (installed.stackNumber - 1) * effect.stackDecrement
          : effect.value;

        switch (effect.type) {
          case 'cargo_capacity':
            cargoCapacity += value;
            break;
          case 'fuel_capacity':
            fuelCapacity += value;
            break;
          case 'hull_points':
            hullPoints += value;
            break;
          case 'speed_modifier':
            speed += value;
            break;
          case 'fuel_efficiency':
            fuelEfficiencyReduction += value;
            break;
        }
      }
    }

    // Fuel efficiency is a percentage reduction
    const fuelEfficiency = Math.max(0.1, 1 - fuelEfficiencyReduction / 100);

    return { cargoCapacity, fuelCapacity, hullPoints, speed, fuelEfficiency, maintenanceCost };
  }

  /** Update ship's cargo capacity based on effective stats */
  private updateShipCargoCapacity(): void {
    if (!this.state.playerShip) return;
    const stats = this.getEffectiveShipStats();
    this.state.playerShip.cargo.capacity = stats.cargoCapacity;
  }

  // --------------------------------------------------------------------------
  // HEADQUARTERS COMMANDS (Phase 1)
  // --------------------------------------------------------------------------

  private cmdEstablishHQ(): CommandResult {
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship to establish HQ.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked to establish HQ.', error: 'NOT_DOCKED' };
    }
    if (this.state.player.headquarters) {
      return { success: false, message: 'You already have a headquarters.', error: 'HQ_EXISTS' };
    }

    const cost = HQ_COSTS.office;
    if (this.state.player.credits < cost) {
      return { success: false, message: `Insufficient funds. Need ${cost} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    const locationId = this.state.playerShip.locationId!;
    const location = this.state.locations[locationId];

    this.state.player.credits -= cost;
    this.state.player.headquarters = {
      locationId,
      level: 'office',
      establishedAt: this.state.time,
      storedCargo: [],
      pendingDeposits: 0,
    };

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Established headquarters at ${location.name} for ${cost} CGC.`,
      details: { locationId, level: 'office', cost },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Headquarters established at ${location.name}! You now have a base for fleet operations.`,
      logs: [log],
    };
  }

  private cmdUpgradeHQ(): CommandResult {
    if (!this.state.player.headquarters) {
      return { success: false, message: 'You need to establish a headquarters first.', error: 'NO_HQ' };
    }
    if (!this.state.playerShip) {
      return { success: false, message: 'You need a ship.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip.docked) {
      return { success: false, message: 'You must be docked.', error: 'NOT_DOCKED' };
    }
    if (this.state.playerShip.locationId !== this.state.player.headquarters.locationId) {
      return { success: false, message: 'You must be at your headquarters to upgrade it.', error: 'NOT_AT_HQ' };
    }

    const currentLevel = this.state.player.headquarters.level;
    const currentIndex = HQ_UPGRADE_PATH.indexOf(currentLevel);
    if (currentIndex >= HQ_UPGRADE_PATH.length - 1) {
      return { success: false, message: 'Headquarters is already at maximum level.', error: 'MAX_LEVEL' };
    }

    const nextLevel = HQ_UPGRADE_PATH[currentIndex + 1];
    const cost = HQ_COSTS[nextLevel];

    if (this.state.player.credits < cost) {
      return { success: false, message: `Insufficient funds. Need ${cost} CGC for ${nextLevel}.`, error: 'INSUFFICIENT_FUNDS' };
    }

    this.state.player.credits -= cost;
    this.state.player.headquarters.level = nextLevel;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Upgraded headquarters to ${nextLevel} for ${cost} CGC.`,
      details: { level: nextLevel, cost },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Headquarters upgraded to ${nextLevel}!`,
      logs: [log],
    };
  }

  private cmdFleetStatus(): CommandResult {
    const lines: string[] = [];

    // HQ status
    if (this.state.player.headquarters) {
      const hq = this.state.player.headquarters;
      const location = this.state.locations[hq.locationId];
      const benefits = HQ_BENEFITS[hq.level];
      lines.push(`=== HEADQUARTERS ===`);
      lines.push(`Location: ${location.name}`);
      lines.push(`Level: ${hq.level}`);
      lines.push(`Docking discount: ${Math.round(benefits.dockingDiscount * 100)}%`);
      if (benefits.cargoStorage > 0) {
        lines.push(`Cargo storage: ${hq.storedCargo.length}/${benefits.cargoStorage}`);
      }
      if (hq.pendingDeposits > 0) {
        lines.push(`Pending deposits: ${hq.pendingDeposits} CGC`);
      }
      lines.push('');
    } else {
      lines.push('No headquarters established.');
      lines.push('');
    }

    // Active ship
    if (this.state.playerShip) {
      const shipClass = this.state.shipClasses[this.state.playerShip.classId];
      lines.push(`=== ACTIVE SHIP ===`);
      lines.push(`${this.state.playerShip.name} (${shipClass.name})`);
      const loc = this.state.playerShip.locationId
        ? this.state.locations[this.state.playerShip.locationId].name
        : 'In transit';
      lines.push(`Location: ${loc}`);
      lines.push('');
    }

    // Fleet ships
    const fleetShipIds = Object.keys(this.state.fleetShips);
    if (fleetShipIds.length > 0) {
      lines.push(`=== FLEET SHIPS (${fleetShipIds.length}) ===`);
      for (const shipId of fleetShipIds) {
        const ship = this.state.fleetShips[shipId];
        const shipClass = this.state.shipClasses[ship.classId];
        const captain = ship.captainId
          ? this.state.player.crew.find(c => c.id === ship.captainId)
          : null;
        const loc = ship.locationId
          ? this.state.locations[ship.locationId].name
          : 'In transit';
        lines.push(`- ${ship.name} (${shipClass.name})`);
        lines.push(`  Status: ${ship.fleetStatus}, Location: ${loc}`);
        lines.push(`  Captain: ${captain?.name ?? 'None'}`);
        lines.push(`  Profit: ${ship.profitToDate} CGC total`);
      }
    } else {
      lines.push('No fleet ships. Buy a fleet ship to expand your operations.');
    }

    return {
      success: true,
      message: lines.join('\n'),
    };
  }

  private cmdCollectDeposits(): CommandResult {
    if (!this.state.player.headquarters) {
      return { success: false, message: 'You need a headquarters to collect deposits.', error: 'NO_HQ' };
    }
    if (!this.state.playerShip?.docked) {
      return { success: false, message: 'You must be docked.', error: 'NOT_DOCKED' };
    }
    if (this.state.playerShip.locationId !== this.state.player.headquarters.locationId) {
      return { success: false, message: 'You must be at your headquarters to collect deposits.', error: 'NOT_AT_HQ' };
    }

    const amount = this.state.player.headquarters.pendingDeposits;
    this.state.player.credits += amount;
    this.state.player.headquarters.pendingDeposits = 0;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Collected ${amount} CGC from fleet deposits.`,
      details: { amount },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Collected ${amount} CGC from fleet deposits.`,
      logs: [log],
    };
  }

  private cmdSwitchShip(shipId: ShipId): CommandResult {
    // Check if it's the current active ship
    if (this.state.playerShip?.id === shipId) {
      return { success: false, message: 'You are already controlling this ship.', error: 'ALREADY_ACTIVE' };
    }

    // Check if the ship is in the fleet
    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }

    // Must be docked
    if (!this.state.playerShip?.docked) {
      return { success: false, message: 'You must be docked to switch ships.', error: 'NOT_DOCKED' };
    }

    // Must be at the same location
    if (this.state.playerShip.locationId !== fleetShip.locationId) {
      const fleetLoc = fleetShip.locationId
        ? this.state.locations[fleetShip.locationId].name
        : 'unknown';
      return { success: false, message: `Fleet ship is at ${fleetLoc}. Travel there to switch.`, error: 'NOT_SAME_LOCATION' };
    }

    // Fleet ship must also be docked
    if (!fleetShip.docked) {
      return { success: false, message: 'Fleet ship is not docked.', error: 'FLEET_NOT_DOCKED' };
    }

    // Swap ships
    const oldActiveShip = this.state.playerShip;

    // Convert active ship to fleet ship
    const newFleetShip: FleetShip = {
      ...oldActiveShip,
      captainId: null,  // Player leaves, ship needs captain
      fleetStatus: 'idle',
      profitToDate: 0,
      profitSinceLastDeposit: 0,
      lastDepositAt: this.state.time,
    };
    this.state.fleetShips[oldActiveShip.id] = newFleetShip;

    // Convert fleet ship to active ship (strip fleet properties)
    const { captainId: _cap, fleetStatus: _fs, profitToDate: _pt, profitSinceLastDeposit: _psl, lastDepositAt: _ld, assignedRouteId: _ar, ...baseShip } = fleetShip;
    this.state.playerShip = baseShip as Ship;

    // Remove from fleet
    delete this.state.fleetShips[shipId];

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: `Switched to ${this.state.playerShip.name}.`,
      details: { oldShipId: oldActiveShip.id, newShipId: shipId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Now controlling ${this.state.playerShip.name}.`,
      logs: [log],
    };
  }

  // --------------------------------------------------------------------------
  // FLEET SHIP COMMANDS (Phase 2)
  // --------------------------------------------------------------------------

  private cmdBuyFleetShip(classId: string, name: string): CommandResult {
    if (!this.state.player.headquarters) {
      return { success: false, message: 'You need a headquarters to buy fleet ships.', error: 'NO_HQ' };
    }
    if (!this.state.playerShip?.docked) {
      return { success: false, message: 'You must be docked to buy ships.', error: 'NOT_DOCKED' };
    }

    const location = this.state.locations[this.state.playerShip.locationId!];
    if (!location.repairAvailable) {
      return { success: false, message: 'Must be at a shipyard (repair facility) to buy ships.', error: 'NO_SHIPYARD' };
    }

    const shipClass = this.state.shipClasses[classId];
    if (!shipClass) {
      return { success: false, message: `Unknown ship class: ${classId}`, error: 'UNKNOWN_CLASS' };
    }

    if (this.state.player.credits < shipClass.basePrice) {
      return { success: false, message: `Insufficient funds. Need ${shipClass.basePrice} CGC.`, error: 'INSUFFICIENT_FUNDS' };
    }

    // Create fleet ship
    const shipId = `fleet_${Date.now()}_${this.rng.int(1000, 9999)}`;
    const fleetShip: FleetShip = {
      id: shipId,
      name: name || `${shipClass.name} ${shipId.slice(-4)}`,
      classId,
      ownerId: 'player',
      hull: shipClass.hullPoints,
      fuel: shipClass.fuelCapacity,
      cargo: {
        capacity: shipClass.cargoCapacity,
        used: 0,
        items: [],
      },
      crew: [],
      upgrades: [],
      locationId: this.state.playerShip.locationId,
      docked: true,
      travelRoute: undefined,
      // Fleet-specific fields
      captainId: null,
      fleetStatus: 'idle',
      profitToDate: 0,
      profitSinceLastDeposit: 0,
      lastDepositAt: this.state.time,
    };

    this.state.player.credits -= shipClass.basePrice;
    this.state.player.ships.push(shipId);
    this.state.fleetShips[shipId] = fleetShip;
    this.state.player.stats.shipsBought++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Purchased fleet ship ${fleetShip.name} (${shipClass.name}) for ${shipClass.basePrice} CGC.`,
      details: { shipId, classId, cost: shipClass.basePrice },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Purchased ${fleetShip.name}! Assign a captain to begin operations.`,
      logs: [log],
    };
  }

  private cmdSellFleetShip(shipId: ShipId): CommandResult {
    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }
    if (!fleetShip.docked) {
      return { success: false, message: 'Fleet ship must be docked to sell.', error: 'NOT_DOCKED' };
    }
    if (fleetShip.cargo.used > 0) {
      return { success: false, message: 'Must empty cargo before selling.', error: 'CARGO_NOT_EMPTY' };
    }
    if (!this.state.playerShip?.docked) {
      return { success: false, message: 'You must be docked.', error: 'NOT_DOCKED' };
    }
    if (this.state.playerShip.locationId !== fleetShip.locationId) {
      return { success: false, message: 'Must be at same location as fleet ship to sell it.', error: 'NOT_SAME_LOCATION' };
    }

    const shipClass = this.state.shipClasses[fleetShip.classId];
    const salePrice = Math.floor(shipClass.basePrice * 0.5);

    // Unassign captain if any
    if (fleetShip.captainId) {
      const captain = this.state.player.crew.find(c => c.id === fleetShip.captainId);
      if (captain) {
        captain.assignedShipId = undefined;
      }
    }

    this.state.player.credits += salePrice;
    this.state.player.ships = this.state.player.ships.filter(id => id !== shipId);
    delete this.state.fleetShips[shipId];
    this.state.player.stats.shipsSold++;

    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Sold fleet ship ${fleetShip.name} for ${salePrice} CGC.`,
      details: { shipId, salePrice },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Sold ${fleetShip.name} for ${salePrice} CGC.`,
      logs: [log],
    };
  }

  private cmdAssignCaptain(crewId: CrewId, shipId: ShipId): CommandResult {
    const crew = this.state.player.crew.find(c => c.id === crewId);
    if (!crew) {
      return { success: false, message: 'Crew member not found.', error: 'CREW_NOT_FOUND' };
    }
    if (crew.role !== 'captain') {
      return { success: false, message: 'Only captains can command fleet ships.', error: 'NOT_CAPTAIN' };
    }
    if (crew.assignedShipId) {
      return { success: false, message: 'Captain is already assigned to another ship.', error: 'ALREADY_ASSIGNED' };
    }

    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }
    if (fleetShip.captainId) {
      return { success: false, message: 'Ship already has a captain assigned.', error: 'HAS_CAPTAIN' };
    }

    crew.assignedShipId = shipId;
    fleetShip.captainId = crewId;
    fleetShip.fleetStatus = 'idle';  // Ready for orders

    const log: LogEntry = {
      time: this.state.time,
      type: 'crew',
      message: `${crew.name} assigned as captain of ${fleetShip.name}.`,
      details: { crewId, shipId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `${crew.name} is now captain of ${fleetShip.name}.`,
      logs: [log],
    };
  }

  private cmdUnassignCaptain(shipId: ShipId): CommandResult {
    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }
    if (!fleetShip.captainId) {
      return { success: false, message: 'Ship has no captain assigned.', error: 'NO_CAPTAIN' };
    }

    const captain = this.state.player.crew.find(c => c.id === fleetShip.captainId);
    if (captain) {
      captain.assignedShipId = undefined;
    }

    const captainName = captain?.name ?? 'Unknown';
    fleetShip.captainId = null;
    fleetShip.fleetStatus = 'idle';
    fleetShip.assignedRouteId = undefined;  // Clear route when captain leaves

    const log: LogEntry = {
      time: this.state.time,
      type: 'crew',
      message: `${captainName} unassigned from ${fleetShip.name}.`,
      details: { shipId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Captain unassigned from ${fleetShip.name}. Ship is now idle.`,
      logs: [log],
    };
  }

  // --------------------------------------------------------------------------
  // TRADE ROUTE COMMANDS (Phase 3)
  // --------------------------------------------------------------------------

  private cmdCreateRoute(name: string): CommandResult {
    const routeId = `route_${Date.now()}_${this.rng.int(1000, 9999)}`;

    this.state.tradeRoutes[routeId] = {
      id: routeId,
      name,
      stops: [],
      assignedShipId: null,
    };

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: `Created trade route "${name}".`,
      details: { routeId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Created trade route "${name}" (${routeId}). Add stops with add_stop command.`,
      logs: [log],
    };
  }

  private cmdAddStop(routeId: TradeRouteId, locationId: LocationId, action: 'buy' | 'sell' | 'both', commodities: CommodityId[]): CommandResult {
    const route = this.state.tradeRoutes[routeId];
    if (!route) {
      return { success: false, message: 'Route not found.', error: 'ROUTE_NOT_FOUND' };
    }

    const location = this.state.locations[locationId];
    if (!location) {
      return { success: false, message: `Unknown location: ${locationId}`, error: 'UNKNOWN_LOCATION' };
    }

    // Validate commodities
    for (const comId of commodities) {
      if (!this.state.commodities[comId]) {
        return { success: false, message: `Unknown commodity: ${comId}`, error: 'UNKNOWN_COMMODITY' };
      }
    }

    route.stops.push({
      locationId,
      action,
      commodities,
    });

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: `Added stop at ${location.name} to route "${route.name}".`,
      details: { routeId, locationId, action, commodities },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Added stop at ${location.name} (${action}: ${commodities.join(', ')}).`,
      logs: [log],
    };
  }

  private cmdAssignRoute(routeId: TradeRouteId, shipId: ShipId): CommandResult {
    const route = this.state.tradeRoutes[routeId];
    if (!route) {
      return { success: false, message: 'Route not found.', error: 'ROUTE_NOT_FOUND' };
    }
    if (route.stops.length < 2) {
      return { success: false, message: 'Route needs at least 2 stops.', error: 'INSUFFICIENT_STOPS' };
    }

    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }
    if (!fleetShip.captainId) {
      return { success: false, message: 'Ship needs a captain to run routes.', error: 'NO_CAPTAIN' };
    }

    // Unassign from previous route if any
    if (route.assignedShipId) {
      const oldShip = this.state.fleetShips[route.assignedShipId];
      if (oldShip) {
        oldShip.assignedRouteId = undefined;
      }
    }

    route.assignedShipId = shipId;
    fleetShip.assignedRouteId = routeId;
    fleetShip.fleetStatus = 'trading';

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: `${fleetShip.name} assigned to route "${route.name}".`,
      details: { routeId, shipId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `${fleetShip.name} now running route "${route.name}".`,
      logs: [log],
    };
  }

  private cmdClearRoute(shipId: ShipId): CommandResult {
    const fleetShip = this.state.fleetShips[shipId];
    if (!fleetShip) {
      return { success: false, message: 'Ship not found in your fleet.', error: 'SHIP_NOT_FOUND' };
    }

    if (fleetShip.assignedRouteId) {
      const route = this.state.tradeRoutes[fleetShip.assignedRouteId];
      if (route) {
        route.assignedShipId = null;
      }
    }

    fleetShip.assignedRouteId = undefined;
    fleetShip.fleetStatus = 'idle';

    const log: LogEntry = {
      time: this.state.time,
      type: 'system',
      message: `${fleetShip.name} route cleared. Ship is now idle.`,
      details: { shipId },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `${fleetShip.name} is now idle.`,
      logs: [log],
    };
  }

  private cmdListRoutes(): CommandResult {
    const routeIds = Object.keys(this.state.tradeRoutes);
    if (routeIds.length === 0) {
      return { success: true, message: 'No trade routes defined.' };
    }

    const lines: string[] = ['=== TRADE ROUTES ==='];
    for (const routeId of routeIds) {
      const route = this.state.tradeRoutes[routeId];
      const assignedShip = route.assignedShipId
        ? this.state.fleetShips[route.assignedShipId]?.name ?? 'Unknown'
        : 'None';
      lines.push(`\n${route.name} (${routeId})`);
      lines.push(`  Assigned to: ${assignedShip}`);
      lines.push(`  Stops: ${route.stops.length}`);
      for (const stop of route.stops) {
        const loc = this.state.locations[stop.locationId];
        lines.push(`    - ${loc.name}: ${stop.action} [${stop.commodities.join(', ')}]`);
      }
    }

    return { success: true, message: lines.join('\n') };
  }

  private cmdRouteStatus(routeId: TradeRouteId): CommandResult {
    const route = this.state.tradeRoutes[routeId];
    if (!route) {
      return { success: false, message: 'Route not found.', error: 'ROUTE_NOT_FOUND' };
    }

    const lines: string[] = [`=== ${route.name} ===`];

    if (route.assignedShipId) {
      const ship = this.state.fleetShips[route.assignedShipId];
      if (ship) {
        const loc = ship.locationId
          ? this.state.locations[ship.locationId].name
          : 'In transit';
        lines.push(`Ship: ${ship.name}`);
        lines.push(`Status: ${ship.fleetStatus}`);
        lines.push(`Location: ${loc}`);
        lines.push(`Profit since last deposit: ${ship.profitSinceLastDeposit} CGC`);
      }
    } else {
      lines.push('No ship assigned.');
    }

    lines.push('\nStops:');
    for (let i = 0; i < route.stops.length; i++) {
      const stop = route.stops[i];
      const loc = this.state.locations[stop.locationId];
      lines.push(`  ${i + 1}. ${loc.name}: ${stop.action} [${stop.commodities.join(', ')}]`);
    }

    return { success: true, message: lines.join('\n') };
  }

  // --------------------------------------------------------------------------
  // MISSION COMMANDS
  // --------------------------------------------------------------------------

  private cmdListMissions(): CommandResult {
    const locationId = this.state.playerShip?.locationId;
    if (!locationId) {
      return { success: false, message: 'You need a ship to view missions.', error: 'NO_SHIP' };
    }
    if (!this.state.playerShip?.docked) {
      return { success: false, message: 'You must be docked to view the mission board.', error: 'NOT_DOCKED' };
    }

    // Handle missing missions state (old sessions)
    if (!this.state.missions || !this.state.missions.available) {
      return { success: true, message: 'No missions available at this location.' };
    }

    const available = this.state.missions.available[locationId] ?? [];
    if (available.length === 0) {
      return { success: true, message: 'No missions available at this location.' };
    }

    const missionList = available.map(m =>
      `- ${m.title} (${m.type}) - ${m.reward.credits} CGC, deadline: ${m.deadline - this.state.time}h`
    ).join('\n');

    return {
      success: true,
      message: `Available missions at ${this.state.locations[locationId].name}:\n${missionList}`,
    };
  }

  private cmdAcceptMission(missionId: string): CommandResult {
    const result = acceptMission(this.state, missionId);
    if (result.logs.length > 0) {
      this.state.log.push(...result.logs);
    }
    return {
      success: result.success,
      message: result.message,
      logs: result.logs,
    };
  }

  private cmdAbandonMission(missionId: string): CommandResult {
    const result = abandonMission(this.state, missionId);
    if (result.logs.length > 0) {
      this.state.log.push(...result.logs);
    }
    return {
      success: result.success,
      message: result.message,
      logs: result.logs,
    };
  }

  private cmdCompleteMission(missionId: string): CommandResult {
    const result = completeMission(this.state, missionId);
    if (result.logs.length > 0) {
      this.state.log.push(...result.logs);
    }
    return {
      success: result.success,
      message: result.message,
      logs: result.logs,
    };
  }

  private cmdMissionStatus(): CommandResult {
    // Handle missing missions state (old sessions)
    if (!this.state.missions || !this.state.missions.active) {
      return { success: true, message: 'No active missions.' };
    }

    const active = this.state.missions.active;
    if (active.length === 0) {
      return { success: true, message: 'No active missions.' };
    }

    const missionList = active.map(m => {
      const timeLeft = m.deadline - this.state.time;
      return `- ${m.title} (${m.type}) - Deadline: ${timeLeft}h, Reward: ${m.reward.credits} CGC`;
    }).join('\n');

    return {
      success: true,
      message: `Active missions:\n${missionList}`,
    };
  }

  // --------------------------------------------------------------------------
  // NEWS COMMANDS
  // --------------------------------------------------------------------------

  private cmdNews(count?: number): CommandResult {
    const newsCount = count ?? 10;
    const formatted = formatRecentNews(this.state, newsCount);

    return {
      success: true,
      message: formatted,
    };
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

    // Check travel event triggers (encounters during travel)
    if (this.state.playerShip?.travelRoute) {
      const travelEvents = checkTriggers('travel', this.state, this.rng);
      for (const event of travelEvents) {
        this.state.activeEvents.push(event);
        this.state.log.push({
          time: this.state.time,
          type: 'event',
          message: `Event: ${event.title}`,
        });
      }
    }

    // Check time-based triggers
    const timeEvents = checkTriggers('time', this.state, this.rng);
    for (const event of timeEvents) {
      this.state.activeEvents.push(event);
      this.state.log.push({
        time: this.state.time,
        type: 'event',
        message: `${event.type === 'news' ? 'News' : 'Event'}: ${event.title}`,
      });
    }

    // Process active events (check expiration)
    processActiveEvents(this.state);

    // NPC simulation (spawning, travel, trading)
    tickNPCShips(this.state, this.rng);

    // Tick fleet ships (automated trading)
    const fleetLogs = tickFleetShips(this.state, this.rng);
    this.state.log.push(...fleetLogs);

    // Mission processing (check deadlines)
    tickMissions(this.state);

    // News effects processing
    tickNewsEffects(this.state);

    // Daily expenses (every 24 hours)
    if (this.state.time % 24 === 0) {
      this.processDaily();
    }

    // Market fluctuations (every 168 hours = 1 week)
    if (this.state.time % 168 === 0) {
      this.updateMarkets();
    }

    // Mission board refresh (every 168 hours = 1 week)
    if (this.state.time % 168 === 0) {
      this.refreshMissionBoards();
    }

    // News generation (every 168 hours = 1 week)
    if (this.state.time % 168 === 0) {
      this.generateNews();
    }

    // Loan payment processing (every 168 hours = 1 week)
    if (this.state.time % 168 === 0) {
      this.processLoanPayments();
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

    // Docking fees (with HQ discount if applicable)
    let dockingFees = 0;
    if (this.state.playerShip?.docked && this.state.playerShip.locationId) {
      const location = this.state.locations[this.state.playerShip.locationId];
      dockingFees = location.dockingFee;

      // Apply HQ docking discount
      if (this.state.player.headquarters &&
          this.state.playerShip.locationId === this.state.player.headquarters.locationId) {
        const discount = HQ_BENEFITS[this.state.player.headquarters.level].dockingDiscount;
        dockingFees = Math.round(dockingFees * (1 - discount));
      }
    }

    // Ship maintenance (includes upgrade maintenance)
    let maintenance = 0;
    if (this.state.playerShip) {
      const effectiveStats = this.getEffectiveShipStats();
      maintenance = effectiveStats.maintenanceCost;
    }

    // Fleet ship maintenance
    let fleetMaintenance = 0;
    for (const shipId of Object.keys(this.state.fleetShips)) {
      const ship = this.state.fleetShips[shipId];
      const shipClass = this.state.shipClasses[ship.classId];
      fleetMaintenance += shipClass.maintenanceCost;
    }

    // Regional HQ passive income
    let passiveIncome = 0;
    if (this.state.player.headquarters) {
      passiveIncome = HQ_BENEFITS[this.state.player.headquarters.level].passiveIncomePerDay;
    }

    const totalExpenses = totalWages + dockingFees + maintenance + fleetMaintenance;
    const netChange = passiveIncome - totalExpenses;

    if (totalExpenses > 0 || passiveIncome > 0) {
      this.state.player.credits += netChange;

      let message = `Daily expenses: ${totalExpenses} CGC (wages: ${totalWages}, docking: ${dockingFees}, maintenance: ${maintenance}`;
      if (fleetMaintenance > 0) {
        message += `, fleet: ${fleetMaintenance}`;
      }
      message += ')';
      if (passiveIncome > 0) {
        message += ` | HQ income: +${passiveIncome} CGC`;
      }

      const log: LogEntry = {
        time: this.state.time,
        type: 'finance',
        message,
        details: { totalWages, dockingFees, maintenance, fleetMaintenance, passiveIncome },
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

  private refreshMissionBoards(): void {
    this.state.missions.available = generateAllMissions(this.state, this.rng);
  }

  private generateNews(): void {
    const headlines = generateWeeklyNews(this.state, this.rng);
    const logs = applyNewsEffects(this.state, headlines);
    for (const log of logs) {
      this.state.log.push(log);
    }
    this.state.news.lastGenerated = this.state.time;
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
  // REPUTATION SYSTEM
  // --------------------------------------------------------------------------

  /**
   * Get player's reputation with a faction
   */
  private getPlayerReputation(factionId: string): number {
    const rep = this.state.player.reputation.find(r => r.factionId === factionId);
    return rep?.reputation ?? 0;
  }

  /**
   * Calculate price modifier based on reputation
   * For buying: discounts for high rep, markups for low rep
   * For selling: bonuses for high rep, penalties for low rep
   */
  private calculateReputationModifier(reputation: number, isSelling: boolean): number {
    let modifier: number;

    if (reputation >= 75) {
      // Allied: 25% better prices
      modifier = 0.75;
    } else if (reputation >= 25) {
      // Friendly: 10% better prices
      modifier = 0.90;
    } else if (reputation >= -24) {
      // Neutral: no modifier
      modifier = 1.0;
    } else if (reputation >= -74) {
      // Unfriendly: 25% worse prices
      modifier = 1.25;
    } else {
      // Hostile: 50% worse prices (though they shouldn't be trading)
      modifier = 1.50;
    }

    // For selling, invert the modifier (high rep = higher sell price)
    if (isSelling) {
      modifier = 2.0 - modifier; // 0.75 becomes 1.25, 1.25 becomes 0.75
    }

    return modifier;
  }

  /**
   * Get price modifier for trading at a location, considering faction reputation
   */
  private getTradePriceModifier(locationId: LocationId, isSelling: boolean): number {
    const location = this.state.locations[locationId];
    if (!location.dominantFaction) {
      return 1.0; // No faction control = no reputation modifier
    }

    const reputation = this.getPlayerReputation(location.dominantFaction);
    return this.calculateReputationModifier(reputation, isSelling);
  }

  /**
   * Check if player can access a faction-controlled location
   */
  private canAccessLocation(locationId: LocationId): { allowed: boolean; reason?: string } {
    const location = this.state.locations[locationId];
    if (!location.dominantFaction) {
      return { allowed: true };
    }

    const reputation = this.getPlayerReputation(location.dominantFaction);
    const faction = this.state.factions[location.dominantFaction];

    // Hostile reputation (-75 or below) denies access
    if (reputation <= -75) {
      return {
        allowed: false,
        reason: `Your hostile reputation with ${faction?.name ?? location.dominantFaction} (-75 or below) denies you access.`,
      };
    }

    return { allowed: true };
  }

  /**
   * Apply reputation change to a faction, with optional spillover to allies/enemies
   */
  adjustReputation(factionId: string, change: number, applySpillover: boolean = true): void {
    // Find or create reputation entry
    let rep = this.state.player.reputation.find(r => r.factionId === factionId);
    if (!rep) {
      rep = { factionId, reputation: 0, lastInteraction: this.state.time };
      this.state.player.reputation.push(rep);
    }

    rep.reputation = Math.max(-100, Math.min(100, rep.reputation + change));
    rep.lastInteraction = this.state.time;

    if (applySpillover && change !== 0) {
      this.applyReputationSpillover(factionId, change);
    }
  }

  /**
   * Apply reputation spillover to allied and enemy factions
   * Public for testing purposes
   */
  applyReputationSpillover(factionId: string, change: number): void {
    const faction = this.state.factions[factionId];
    if (!faction) return;

    for (const [otherId, relationship] of Object.entries(faction.relationships)) {
      // Spillover factor: 25% of change, scaled by relationship (-100 to 100)
      const spilloverFactor = relationship / 100;
      const spilloverAmount = Math.round(change * spilloverFactor * 0.25);

      if (spilloverAmount !== 0) {
        // Find or create reputation entry for the related faction
        let otherRep = this.state.player.reputation.find(r => r.factionId === otherId);
        if (!otherRep) {
          otherRep = { factionId: otherId, reputation: 0, lastInteraction: this.state.time };
          this.state.player.reputation.push(otherRep);
        }

        otherRep.reputation = Math.max(-100, Math.min(100, otherRep.reputation + spilloverAmount));
      }
    }
  }

  // --------------------------------------------------------------------------
  // FINANCE COMMANDS
  // --------------------------------------------------------------------------

  private getFinanceState(): FinanceState {
    if (!this.state.player.finance) {
      this.state.player.finance = this.createStartingFinance();
    }
    return this.state.player.finance;
  }

  private cmdCreditReport(): CommandResult {
    const finance = this.getFinanceState();
    const breakdown = getScoreBreakdown(finance.credit);

    const lines = [
      `Credit Score: ${finance.credit.score} (${finance.credit.tier.replace('_', ' ').toUpperCase()})`,
      '',
      'Score Factors:',
      `  Payment History: ${Math.round(breakdown.paymentHistory)}/100`,
      `  Credit Utilization: ${Math.round(breakdown.creditUtilization)}/100`,
      `  Credit Age: ${Math.round(breakdown.creditAge)}/100`,
      `  Credit Mix: ${Math.round(breakdown.creditMix)}/100`,
      `  New Credit: ${Math.round(breakdown.newCredit)}/100`,
      '',
      `Total Debt: ${finance.totalDebt} CGC`,
      `Weekly Payments: ${Math.round(finance.weeklyPayments)} CGC`,
      `Credit Utilization: ${Math.round(finance.creditUtilization * 100)}%`,
    ];

    if (finance.credit.bankruptcies.length > 0) {
      lines.push('', `Bankruptcies on record: ${finance.credit.bankruptcies.length}`);
    }

    return { success: true, message: lines.join('\n') };
  }

  private cmdListLenders(): CommandResult {
    const lines = ['Available Lenders:'];

    for (const lender of Object.values(this.state.lenders)) {
      lines.push(`\n${lender.name} (${lender.id})`);
      lines.push(`  Type: ${lender.type}, Floor Rate: ${(lender.floorRate * 100).toFixed(1)}%`);
      lines.push('  Products:');

      for (const product of lender.products) {
        const rateRange = `${(product.baseRate * 100).toFixed(1)}%+`;
        const termRange = `${product.termDays.min}-${product.termDays.max} days`;
        lines.push(`    - ${product.name}: ${product.minAmount}-${product.maxAmount} CGC at ${rateRange}, ${termRange}`);
        lines.push(`      Requires: ${product.requirements.minCreditScore}+ credit score`);
      }
    }

    return { success: true, message: lines.join('\n') };
  }

  private cmdListLoans(): CommandResult {
    const finance = this.getFinanceState();
    const loans = Object.values(finance.loans);

    if (loans.length === 0) {
      return { success: true, message: 'You have no active loans.' };
    }

    const lines = ['Your Loans:'];

    for (const loan of loans) {
      const lender = this.state.lenders[loan.lenderId];
      const daysUntilPayment = Math.max(0, Math.ceil((loan.nextPaymentDue - this.state.time) / 24));

      lines.push(`\n${loan.id} - ${lender?.name || loan.lenderId}`);
      lines.push(`  Status: ${loan.status.toUpperCase()}`);
      lines.push(`  Balance: ${Math.round(loan.balance)} CGC (of ${loan.principal} principal)`);
      lines.push(`  Rate: ${(loan.rate * 100).toFixed(1)}%`);
      lines.push(`  Weekly Payment: ${Math.round(loan.weeklyPayment)} CGC`);
      lines.push(`  Next payment due in: ${daysUntilPayment} days`);

      if (loan.daysLate > 0) {
        lines.push(`  LATE: ${loan.daysLate} days overdue!`);
      }
    }

    return { success: true, message: lines.join('\n') };
  }

  private cmdApplyLoan(
    lenderId: string,
    productId: string,
    amount: number,
    termDays: number,
    collateralId?: string
  ): CommandResult {
    const finance = this.getFinanceState();
    const lender = this.state.lenders[lenderId];

    if (!lender) {
      return { success: false, message: `Unknown lender: ${lenderId}`, error: 'NO_LENDER' };
    }

    const product = lender.products.find(p => p.id === productId);
    if (!product) {
      return { success: false, message: `Unknown product: ${productId}`, error: 'INVALID_PRODUCT' };
    }

    const application: LoanApplication = {
      lenderId,
      productId,
      amount,
      termDays,
      collateralId,
    };

    // Record the inquiry
    recordInquiry(finance.credit, {
      time: this.state.time,
      lenderId,
      approved: false, // Will update if approved
    });

    const decision = evaluateLoanApplication(
      finance.credit,
      lender,
      product,
      application,
      finance.totalDebt,
      this.state.player.credits,
      this.state.time
    );

    if (!decision.approved) {
      return {
        success: false,
        message: `Loan denied: ${decision.reason}`,
        error: 'LOAN_DENIED',
      };
    }

    // Mark inquiry as approved
    const lastInquiry = finance.credit.inquiries[finance.credit.inquiries.length - 1];
    if (lastInquiry) {
      lastInquiry.approved = true;
    }

    // Create the loan account
    const account = createLoanAccount(decision, application, this.state.time);

    // Add to player's loans
    finance.loans[account.id] = account;
    finance.totalDebt += account.principal;
    finance.weeklyPayments += account.weeklyPayment;
    finance.creditUtilization = this.calculateCreditUtilization(finance);

    // Set oldest account date if this is first loan
    if (finance.credit.oldestAccountDate === null) {
      finance.credit.oldestAccountDate = this.state.time;
    }

    // Add credits to player
    this.state.player.credits += amount;

    // Log the transaction
    const log: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Loan approved: ${amount} CGC from ${lender.name} at ${(decision.rate! * 100).toFixed(1)}%`,
      details: { loanId: account.id, amount, rate: decision.rate },
    };
    this.state.log.push(log);

    return {
      success: true,
      message: `Loan approved! ${amount} CGC deposited at ${(decision.rate! * 100).toFixed(1)}% annual rate.\nWeekly payment: ${Math.round(decision.weeklyPayment!)} CGC.\nTotal interest: ${Math.round(decision.totalInterest!)} CGC.\nLoan ID: ${account.id}`,
      logs: [log],
    };
  }

  private cmdPayLoan(loanId: string, amount?: number): CommandResult {
    const finance = this.getFinanceState();
    const loan = finance.loans[loanId];

    if (!loan) {
      return { success: false, message: `Unknown loan: ${loanId}`, error: 'LOAN_NOT_FOUND' };
    }

    if (loan.status === 'paid_off') {
      return { success: false, message: 'This loan is already paid off.', error: 'ALREADY_PAID_OFF' };
    }

    const paymentAmount = amount ?? loan.weeklyPayment;

    if (paymentAmount > this.state.player.credits) {
      return {
        success: false,
        message: `Insufficient funds. You have ${this.state.player.credits} CGC, need ${paymentAmount} CGC.`,
        error: 'INSUFFICIENT_FUNDS',
      };
    }

    const previousBalance = loan.balance;
    const result = processLoanPayment(loan, paymentAmount, this.state.time);

    // Deduct payment from player
    this.state.player.credits -= result.amountPaid;

    // Update finance totals
    const balanceReduction = previousBalance - result.remainingBalance;
    finance.totalDebt = Math.max(0, finance.totalDebt - balanceReduction);

    // Record credit event
    const eventType = result.shortfall && result.shortfall > 0 ? 'payment_late' : 'payment_on_time';
    recordCreditEvent(finance.credit, {
      time: this.state.time,
      type: eventType,
      amount: result.amountPaid,
      lenderId: loan.lenderId,
      loanId: loan.id,
    }, this.state.time);

    // Handle payoff (check remainingBalance since processLoanPayment mutates status)
    if (result.remainingBalance === 0) {
      finance.weeklyPayments -= loan.weeklyPayment;
      recordCreditEvent(finance.credit, {
        time: this.state.time,
        type: 'payoff',
        amount: loan.principal,
        lenderId: loan.lenderId,
        loanId: loan.id,
      }, this.state.time);

      const payoffLog: LogEntry = {
        time: this.state.time,
        type: 'finance',
        message: `Loan ${loanId} paid off!`,
        details: { loanId, principalPaid: result.principalPaid, interestPaid: result.interestPaid },
      };
      this.state.log.push(payoffLog);

      return {
        success: true,
        message: `Loan paid off! Principal: ${Math.round(result.principalPaid)} CGC, Interest: ${Math.round(result.interestPaid)} CGC.`,
        logs: [payoffLog],
      };
    }

    const paymentLog: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Loan payment: ${Math.round(result.amountPaid)} CGC to ${loanId}`,
      details: { loanId, amountPaid: result.amountPaid, remainingBalance: result.remainingBalance },
    };
    this.state.log.push(paymentLog);

    return {
      success: true,
      message: `Payment of ${Math.round(result.amountPaid)} CGC made. Principal: ${Math.round(result.principalPaid)} CGC, Interest: ${Math.round(result.interestPaid)} CGC. Remaining: ${Math.round(result.remainingBalance)} CGC.`,
      logs: [paymentLog],
    };
  }

  private cmdPayoffLoan(loanId: string): CommandResult {
    const finance = this.getFinanceState();
    const loan = finance.loans[loanId];

    if (!loan) {
      return { success: false, message: `Unknown loan: ${loanId}`, error: 'LOAN_NOT_FOUND' };
    }

    if (loan.status === 'paid_off') {
      return { success: false, message: 'This loan is already paid off.', error: 'ALREADY_PAID_OFF' };
    }

    const payoffAmount = getPayoffAmount(loan);

    if (payoffAmount > this.state.player.credits) {
      return {
        success: false,
        message: `Insufficient funds to pay off loan. Need ${Math.round(payoffAmount)} CGC, you have ${this.state.player.credits} CGC.`,
        error: 'INSUFFICIENT_FUNDS',
      };
    }

    return this.cmdPayLoan(loanId, payoffAmount);
  }

  private calculateCreditUtilization(finance: FinanceState): number {
    // Simple utilization based on total debt / credit limit
    // For now, use a simple heuristic: utilization = debt / (debt + credits)
    const totalCredit = finance.totalDebt + this.state.player.credits;
    if (totalCredit === 0) return 0;
    return finance.totalDebt / totalCredit;
  }

  /**
   * Process weekly loan payments automatically.
   * Called every 168 hours (1 week).
   */
  private processLoanPayments(): void {
    const finance = this.state.player.finance;
    if (!finance) return;

    for (const loan of Object.values(finance.loans)) {
      // Skip paid off loans
      if (loan.status === 'paid_off') continue;

      // Skip if payment not yet due
      if (this.state.time < loan.nextPaymentDue) continue;

      // Attempt auto-payment if player has funds
      if (this.state.player.credits >= loan.weeklyPayment) {
        const previousBalance = loan.balance;
        const result = processLoanPayment(loan, loan.weeklyPayment, this.state.time);

        // Deduct from player
        this.state.player.credits -= result.amountPaid;

        // Update finance totals
        const balanceReduction = previousBalance - result.remainingBalance;
        finance.totalDebt = Math.max(0, finance.totalDebt - balanceReduction);

        // Record credit event
        recordCreditEvent(finance.credit, {
          time: this.state.time,
          type: 'payment_on_time',
          amount: result.amountPaid,
          lenderId: loan.lenderId,
          loanId: loan.id,
        }, this.state.time);

        // Log the payment
        const paymentLog: LogEntry = {
          time: this.state.time,
          type: 'finance',
          message: `Auto-payment: ${Math.round(result.amountPaid)} CGC to loan ${loan.id}`,
          details: { loanId: loan.id, amountPaid: result.amountPaid },
        };
        this.state.log.push(paymentLog);

        // Handle payoff
        if (result.remainingBalance === 0) {
          finance.weeklyPayments -= loan.weeklyPayment;
          recordCreditEvent(finance.credit, {
            time: this.state.time,
            type: 'payoff',
            amount: loan.principal,
            lenderId: loan.lenderId,
            loanId: loan.id,
          }, this.state.time);

          const payoffLog: LogEntry = {
            time: this.state.time,
            type: 'finance',
            message: `Loan ${loan.id} fully paid off!`,
            details: { loanId: loan.id },
          };
          this.state.log.push(payoffLog);
        }
      } else {
        // Missed payment handling
        this.handleMissedPayment(loan, finance);
      }
    }

    // Update credit utilization
    finance.creditUtilization = this.calculateCreditUtilization(finance);
  }

  /**
   * Handle a missed loan payment.
   * Updates loan status and records credit event.
   */
  private handleMissedPayment(loan: import('../types.js').LoanAccount, finance: FinanceState): void {
    // Calculate days late
    const hoursLate = this.state.time - loan.nextPaymentDue;
    const daysLate = Math.floor(hoursLate / 24);
    loan.daysLate = daysLate;

    // Update status based on lateness
    // Day 1-7: Late
    // Day 8-30: Delinquent
    // Day 31+: Default
    if (daysLate >= 31) {
      loan.status = 'default';
      recordCreditEvent(finance.credit, {
        time: this.state.time,
        type: 'default',
        amount: loan.balance,
        lenderId: loan.lenderId,
        loanId: loan.id,
      }, this.state.time);
    } else if (daysLate >= 8) {
      loan.status = 'delinquent';
      recordCreditEvent(finance.credit, {
        time: this.state.time,
        type: 'payment_missed',
        amount: loan.weeklyPayment,
        lenderId: loan.lenderId,
        loanId: loan.id,
      }, this.state.time);
    } else if (daysLate >= 1) {
      loan.status = 'late';
      recordCreditEvent(finance.credit, {
        time: this.state.time,
        type: 'payment_late',
        amount: loan.weeklyPayment,
        lenderId: loan.lenderId,
        loanId: loan.id,
      }, this.state.time);
    }

    // Log the missed payment
    const missedLog: LogEntry = {
      time: this.state.time,
      type: 'finance',
      message: `Missed payment on loan ${loan.id}. Status: ${loan.status.toUpperCase()}`,
      details: { loanId: loan.id, daysLate, status: loan.status },
    };
    this.state.log.push(missedLog);

    // Advance next payment due (player still owes, but clock moves)
    loan.nextPaymentDue += 168; // Next week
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
