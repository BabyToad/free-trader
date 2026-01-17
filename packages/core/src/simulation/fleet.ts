/**
 * Fleet Ship Simulation
 *
 * Manages automated fleet ships running trade routes.
 * Fleet ships buy/sell according to route stops and deposit profits at HQ.
 */

import type {
  GameState,
  FleetShip,
  LocationId,
  CommodityId,
  TradeRoute,
  TradeRouteStop,
  LogEntry,
} from '../types.js';
import { SeededRandom } from '../utils/random.js';
import { CAPTAIN_PROFIT_CUT } from '../data/loader.js';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Random event probabilities per travel leg */
const FLEET_EVENTS = {
  /** Chance of pirate attack on high-hazard routes */
  PIRATE_ATTACK: 0.02,
  /** Chance of customs inspection if carrying contraband */
  CUSTOMS_INSPECTION: 0.05,
  /** Chance of mechanical failure */
  MECHANICAL_FAILURE: 0.01,
  /** Chance of windfall trade (bonus profit) */
  WINDFALL: 0.03,
};

// ============================================================================
// FLEET TICK BEHAVIOR
// ============================================================================

/**
 * Process one hour of fleet ship simulation
 */
export function tickFleetShips(state: GameState, rng: SeededRandom): LogEntry[] {
  const logs: LogEntry[] = [];

  for (const shipId of Object.keys(state.fleetShips)) {
    const ship = state.fleetShips[shipId];

    // Skip ships without captains (idle)
    if (!ship.captainId) continue;

    // Skip ships not assigned to routes
    if (!ship.assignedRouteId) continue;

    const route = state.tradeRoutes[ship.assignedRouteId];
    if (!route || route.stops.length < 2) continue;

    // Process ship based on status
    if (ship.fleetStatus === 'traveling') {
      processFleetTravel(ship, state, route, rng, logs);
    } else if (ship.fleetStatus === 'trading') {
      processFleetTrading(ship, state, route, rng, logs);
    }
    // 'idle', 'damaged', 'destroyed' ships don't process
  }

  return logs;
}

/**
 * Process a fleet ship that is traveling
 */
function processFleetTravel(
  ship: FleetShip,
  state: GameState,
  route: TradeRoute,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!ship.travelRoute) {
    // Not actually traveling, switch to trading
    ship.fleetStatus = 'trading';
    return;
  }

  // Check if arrived
  if (state.time >= ship.travelRoute.arrivesAt) {
    completeFleetTravel(ship, state, route, rng, logs);
  }
}

/**
 * Complete fleet ship travel and dock at destination
 */
function completeFleetTravel(
  ship: FleetShip,
  state: GameState,
  _route: TradeRoute,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!ship.travelRoute) return;

  const destination = ship.travelRoute.to;
  ship.locationId = destination;
  ship.travelRoute = undefined;
  ship.docked = true;
  ship.fleetStatus = 'trading';

  const location = state.locations[destination];

  // Check for random events on arrival
  const eventLog = checkFleetEvent(ship, state, rng);
  if (eventLog) {
    logs.push(eventLog);
    // If ship damaged/destroyed, stop here (cast to bypass narrowing)
    const currentStatus: string = ship.fleetStatus;
    if (currentStatus === 'damaged' || currentStatus === 'destroyed') {
      return;
    }
  }

  // Check if at HQ - deposit profits
  if (state.player.headquarters && destination === state.player.headquarters.locationId) {
    depositProfitsAtHQ(ship, state, logs);
  }

  logs.push({
    time: state.time,
    type: 'travel',
    message: `Fleet ship ${ship.name} arrived at ${location.name}.`,
    details: { shipId: ship.id, locationId: destination },
  });
}

/**
 * Process a fleet ship that is trading at a location
 */
function processFleetTrading(
  ship: FleetShip,
  state: GameState,
  route: TradeRoute,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!ship.locationId || !ship.docked) return;

  // Find current stop on route
  const currentStop = getCurrentStop(ship, route);
  if (!currentStop) {
    // Not at a route stop, travel to first stop
    startFleetTravel(ship, state, route.stops[0].locationId, logs);
    return;
  }

  // Execute trades based on stop configuration
  executeStopTrades(ship, state, currentStop, rng, logs);

  // Move to next stop
  const nextStop = getNextStop(ship, route);
  if (nextStop && nextStop.locationId !== ship.locationId) {
    startFleetTravel(ship, state, nextStop.locationId, logs);
  }
}

/**
 * Get the current stop on the route that matches ship's location
 */
function getCurrentStop(ship: FleetShip, route: TradeRoute): TradeRouteStop | null {
  return route.stops.find(s => s.locationId === ship.locationId) ?? null;
}

/**
 * Get the next stop in the route cycle
 */
function getNextStop(ship: FleetShip, route: TradeRoute): TradeRouteStop | null {
  const currentIndex = route.stops.findIndex(s => s.locationId === ship.locationId);
  if (currentIndex === -1) return route.stops[0];

  // Cycle back to start
  const nextIndex = (currentIndex + 1) % route.stops.length;
  return route.stops[nextIndex];
}

/**
 * Execute buy/sell trades at a route stop
 */
function executeStopTrades(
  ship: FleetShip,
  state: GameState,
  stop: TradeRouteStop,
  _rng: SeededRandom,
  logs: LogEntry[]
): void {
  const locationId = ship.locationId!;

  // Sell first (to free up cargo space and credits)
  if (stop.action === 'sell' || stop.action === 'both') {
    for (const commodityId of stop.commodities) {
      fleetSellCargo(ship, state, locationId, commodityId, logs);
    }
  }

  // Buy
  if (stop.action === 'buy' || stop.action === 'both') {
    for (const commodityId of stop.commodities) {
      fleetBuyCargo(ship, state, locationId, commodityId, logs);
    }
  }
}

/**
 * Fleet ship sells cargo at a location
 */
function fleetSellCargo(
  ship: FleetShip,
  state: GameState,
  locationId: LocationId,
  commodityId: CommodityId,
  logs: LogEntry[]
): void {
  const item = ship.cargo.items.find(i => i.commodityId === commodityId);
  if (!item || item.quantity <= 0) return;

  const commodity = state.commodities[commodityId];
  if (!commodity) return;

  const price = state.markets.prices[locationId]?.[commodityId] ?? commodity.basePrice;
  const revenue = price * item.quantity;
  const cost = item.purchasePrice * item.quantity;
  const profit = revenue - cost;

  // Record profit (before captain cut)
  if (profit > 0) {
    ship.profitSinceLastDeposit += profit;
    ship.profitToDate += profit;
  }

  // Update cargo
  ship.cargo.used -= item.quantity * commodity.volumePerUnit;
  ship.cargo.items = ship.cargo.items.filter(i => i.commodityId !== commodityId);

  // Impact market
  adjustMarket(state, locationId, commodityId, item.quantity, 'sell');

  if (item.quantity > 0) {
    logs.push({
      time: state.time,
      type: 'trade',
      message: `${ship.name} sold ${item.quantity} ${commodity.name} for ${revenue} CGC (profit: ${profit >= 0 ? '+' : ''}${profit}).`,
      details: { shipId: ship.id, commodityId, quantity: item.quantity, revenue, profit },
    });
  }
}

/**
 * Fleet ship buys cargo at a location
 */
function fleetBuyCargo(
  ship: FleetShip,
  state: GameState,
  locationId: LocationId,
  commodityId: CommodityId,
  logs: LogEntry[]
): void {
  const commodity = state.commodities[commodityId];
  if (!commodity) return;

  const price = state.markets.prices[locationId]?.[commodityId] ?? commodity.basePrice;

  // Calculate how much we can buy
  const availableSpace = ship.cargo.capacity - ship.cargo.used;
  const maxBySpace = Math.floor(availableSpace / commodity.volumePerUnit);

  if (maxBySpace <= 0) return;

  // Fleet ships have unlimited credits (they use company funds)
  // In practice, buy up to 80% of remaining space
  const quantity = Math.floor(maxBySpace * 0.8);

  if (quantity <= 0) return;

  // Add to cargo
  const existing = ship.cargo.items.find(i => i.commodityId === commodityId);
  if (existing) {
    // Average purchase price
    existing.purchasePrice = Math.round(
      (existing.purchasePrice * existing.quantity + price * quantity) / (existing.quantity + quantity)
    );
    existing.quantity += quantity;
  } else {
    ship.cargo.items.push({
      commodityId,
      quantity,
      purchasePrice: price,
      purchaseLocation: locationId,
    });
  }
  ship.cargo.used += quantity * commodity.volumePerUnit;

  // Impact market
  adjustMarket(state, locationId, commodityId, quantity, 'buy');

  logs.push({
    time: state.time,
    type: 'trade',
    message: `${ship.name} bought ${quantity} ${commodity.name} for ${price * quantity} CGC.`,
    details: { shipId: ship.id, commodityId, quantity, cost: price * quantity },
  });
}

/**
 * Start fleet ship travel to a destination
 */
function startFleetTravel(
  ship: FleetShip,
  state: GameState,
  destinationId: LocationId,
  logs: LogEntry[]
): void {
  if (!ship.locationId) return;
  if (ship.locationId === destinationId) return;

  // Find route
  const route = state.routes.find(
    r => (r.from === ship.locationId && r.to === destinationId) ||
         (r.to === ship.locationId && r.from === destinationId)
  );

  if (!route) {
    // No direct route, stay idle
    logs.push({
      time: state.time,
      type: 'system',
      message: `${ship.name} cannot find route to ${state.locations[destinationId].name}.`,
      details: { shipId: ship.id, destinationId },
    });
    return;
  }

  // Check fuel
  if (ship.fuel < route.fuelCost) {
    // Auto-refuel (deducted from profits)
    const shipClass = state.shipClasses[ship.classId];
    const fuelNeeded = shipClass.fuelCapacity - ship.fuel;
    const fuelCost = fuelNeeded * 10; // FUEL_PRICE
    ship.fuel = shipClass.fuelCapacity;
    ship.profitSinceLastDeposit -= fuelCost;
  }

  // Calculate travel time
  const shipClass = state.shipClasses[ship.classId];
  const travelHours = Math.round(route.baseHours / (shipClass?.speed ?? 1));

  // Start travel
  ship.fuel -= route.fuelCost;
  ship.docked = false;
  ship.fleetStatus = 'traveling';
  ship.travelRoute = {
    from: ship.locationId,
    to: destinationId,
    departedAt: state.time,
    arrivesAt: state.time + travelHours,
  };
  ship.locationId = null;

  const destination = state.locations[destinationId];
  logs.push({
    time: state.time,
    type: 'travel',
    message: `${ship.name} departed for ${destination.name}. ETA: ${travelHours}h.`,
    details: { shipId: ship.id, destinationId, travelHours },
  });
}

/**
 * Deposit profits at HQ
 */
function depositProfitsAtHQ(
  ship: FleetShip,
  state: GameState,
  logs: LogEntry[]
): void {
  if (!state.player.headquarters) return;
  if (ship.profitSinceLastDeposit <= 0) return;

  const grossProfit = ship.profitSinceLastDeposit;
  const captainCut = Math.round(grossProfit * CAPTAIN_PROFIT_CUT);
  const companyShare = grossProfit - captainCut;

  state.player.headquarters.pendingDeposits += companyShare;
  ship.profitSinceLastDeposit = 0;
  ship.lastDepositAt = state.time;

  logs.push({
    time: state.time,
    type: 'finance',
    message: `${ship.name} deposited ${companyShare} CGC at HQ (captain kept ${captainCut} CGC).`,
    details: { shipId: ship.id, grossProfit, captainCut, companyShare },
  });
}

/**
 * Check for random fleet events
 */
function checkFleetEvent(
  ship: FleetShip,
  state: GameState,
  rng: SeededRandom
): LogEntry | null {
  // Pirate attack (higher on hazardous routes)
  if (rng.next() < FLEET_EVENTS.PIRATE_ATTACK) {
    return handlePirateAttack(ship, state, rng);
  }

  // Customs inspection (if carrying contraband)
  const hasContraband = ship.cargo.items.some(
    i => state.commodities[i.commodityId]?.illegal
  );
  if (hasContraband && rng.next() < FLEET_EVENTS.CUSTOMS_INSPECTION) {
    return handleCustomsInspection(ship, state, rng);
  }

  // Mechanical failure
  if (rng.next() < FLEET_EVENTS.MECHANICAL_FAILURE) {
    return handleMechanicalFailure(ship, state, rng);
  }

  // Windfall trade
  if (rng.next() < FLEET_EVENTS.WINDFALL) {
    return handleWindfall(ship, state, rng);
  }

  return null;
}

/**
 * Handle pirate attack on fleet ship
 */
function handlePirateAttack(
  ship: FleetShip,
  state: GameState,
  rng: SeededRandom
): LogEntry {
  // Damage hull
  const shipClass = state.shipClasses[ship.classId];
  const damage = rng.int(10, 30);
  ship.hull = Math.max(0, ship.hull - damage);

  // Lose some cargo
  if (ship.cargo.items.length > 0) {
    const lostItem = rng.pick(ship.cargo.items);
    const lostQuantity = Math.ceil(lostItem.quantity * rng.float(0.2, 0.5));
    const commodity = state.commodities[lostItem.commodityId];

    lostItem.quantity -= lostQuantity;
    ship.cargo.used -= lostQuantity * (commodity?.volumePerUnit ?? 1);

    if (lostItem.quantity <= 0) {
      ship.cargo.items = ship.cargo.items.filter(i => i !== lostItem);
    }
  }

  if (ship.hull <= 0) {
    ship.fleetStatus = 'destroyed';
    return {
      time: state.time,
      type: 'event',
      message: `${ship.name} was destroyed by pirates!`,
      details: { shipId: ship.id, damage },
    };
  }

  if (ship.hull < shipClass.hullPoints * 0.3) {
    ship.fleetStatus = 'damaged';
    return {
      time: state.time,
      type: 'event',
      message: `${ship.name} was attacked by pirates and is damaged. Needs repair.`,
      details: { shipId: ship.id, damage, hull: ship.hull },
    };
  }

  return {
    time: state.time,
    type: 'event',
    message: `${ship.name} fought off pirates but took ${damage} hull damage.`,
    details: { shipId: ship.id, damage },
  };
}

/**
 * Handle customs inspection
 */
function handleCustomsInspection(
  ship: FleetShip,
  state: GameState,
  _rng: SeededRandom
): LogEntry {
  // Find contraband
  const contraband = ship.cargo.items.filter(
    i => state.commodities[i.commodityId]?.illegal
  );

  // Confiscate contraband
  let confiscatedValue = 0;
  for (const item of contraband) {
    const commodity = state.commodities[item.commodityId];
    if (!commodity) continue;

    confiscatedValue += item.quantity * item.purchasePrice;
    ship.cargo.used -= item.quantity * commodity.volumePerUnit;
  }

  ship.cargo.items = ship.cargo.items.filter(
    i => !state.commodities[i.commodityId]?.illegal
  );

  // Fine
  const fine = Math.round(confiscatedValue * 0.5);
  ship.profitSinceLastDeposit -= fine;

  return {
    time: state.time,
    type: 'event',
    message: `${ship.name} was inspected by customs. Contraband confiscated, fined ${fine} CGC.`,
    details: { shipId: ship.id, confiscatedValue, fine },
  };
}

/**
 * Handle mechanical failure
 */
function handleMechanicalFailure(
  ship: FleetShip,
  state: GameState,
  _rng: SeededRandom
): LogEntry {
  ship.fleetStatus = 'damaged';

  return {
    time: state.time,
    type: 'event',
    message: `${ship.name} suffered mechanical failure and needs repair.`,
    details: { shipId: ship.id },
  };
}

/**
 * Handle windfall trade bonus
 */
function handleWindfall(
  ship: FleetShip,
  state: GameState,
  rng: SeededRandom
): LogEntry {
  const bonus = rng.int(50, 200);
  ship.profitSinceLastDeposit += bonus;
  ship.profitToDate += bonus;

  return {
    time: state.time,
    type: 'trade',
    message: `${ship.name} found a lucky trade opportunity! Bonus: +${bonus} CGC.`,
    details: { shipId: ship.id, bonus },
  };
}

/**
 * Adjust market prices based on fleet trading
 */
function adjustMarket(
  state: GameState,
  locationId: LocationId,
  commodityId: CommodityId,
  quantity: number,
  action: 'buy' | 'sell'
): void {
  const currentPrice = state.markets.prices[locationId]?.[commodityId];
  if (!currentPrice) return;

  // Impact proportional to quantity
  const impactFactor = Math.min(0.05, quantity * 0.001);

  if (action === 'buy') {
    state.markets.prices[locationId][commodityId] = Math.round(
      currentPrice * (1 + impactFactor)
    );
    state.markets.supply[locationId][commodityId] = Math.max(
      0.1,
      (state.markets.supply[locationId][commodityId] ?? 0.5) - impactFactor
    );
  } else {
    state.markets.prices[locationId][commodityId] = Math.round(
      currentPrice * (1 - impactFactor)
    );
    state.markets.supply[locationId][commodityId] = Math.min(
      0.9,
      (state.markets.supply[locationId][commodityId] ?? 0.5) + impactFactor
    );
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export { FLEET_EVENTS };
