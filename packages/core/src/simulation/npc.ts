/**
 * NPC Ship Simulation
 *
 * Manages NPC traders, patrols, and their impact on the game world.
 * NPCs spawn, travel, trade, and interact with the market.
 */

import type {
  GameState,
  Ship,
  ShipId,
  LocationId,
  CommodityId,
  TravelRoute,
  LogEntry,
} from '../types.js';
import { SeededRandom } from '../utils/random.js';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Maximum number of NPC ships in the world */
const MAX_NPC_SHIPS = 50;

/** Base spawn probability per hour */
const SPAWN_PROBABILITY = 0.02; // 2% per hour

/** NPC decision probabilities */
const DECISION = {
  /** Chance NPC decides to travel when docked */
  TRAVEL: 0.1,
  /** Chance NPC decides to trade when docked */
  TRADE: 0.3,
  /** Minimum time docked before leaving (hours) */
  MIN_DOCK_TIME: 12,
};

/** NPC owner prefixes for different types */
const NPC_TYPES = {
  TRADER: 'npc_trader_',
  PATROL: 'npc_patrol_',
  COURIER: 'npc_courier_',
};

// ============================================================================
// NPC SPAWNING
// ============================================================================

/**
 * Check if a new NPC should spawn and create it
 */
export function maybeSpawnNPC(state: GameState, rng: SeededRandom): Ship | null {
  // Don't spawn if at max
  if (Object.keys(state.npcShips).length >= MAX_NPC_SHIPS) {
    return null;
  }

  // Roll for spawn
  if (rng.next() > SPAWN_PROBABILITY) {
    return null;
  }

  return spawnNPC(state, rng);
}

/**
 * Create a new NPC ship at a random location
 */
export function spawnNPC(state: GameState, rng: SeededRandom): Ship {
  // Pick a random location with higher weight for trading hubs
  const locations = Object.values(state.locations);
  const weights = locations.map((loc) => {
    let weight = 1;
    // Higher population = more spawns
    weight += loc.population * 0.5;
    // Trading locations spawn more NPCs
    if (loc.repairAvailable) weight += 2;
    if (loc.fuelAvailable) weight += 1;
    return weight;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let roll = rng.next() * totalWeight;
  let selectedLocation = locations[0];

  for (let i = 0; i < locations.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      selectedLocation = locations[i];
      break;
    }
  }

  // Determine NPC type
  const npcType = selectNPCType(selectedLocation, rng);

  // Select appropriate ship class
  const shipClass = selectShipClass(state, npcType, rng);

  // Generate ship ID (deterministic based on game time and RNG)
  const shipId = `${npcType}${state.time}_${rng.int(1000, 9999)}`;

  // Create the ship
  const ship: Ship = {
    id: shipId,
    name: generateNPCShipName(npcType, rng),
    classId: shipClass.id,
    ownerId: npcType,
    hull: shipClass.hullPoints,
    fuel: shipClass.fuelCapacity,
    cargo: {
      capacity: shipClass.cargoCapacity,
      used: 0,
      items: [],
    },
    crew: [], // NPCs don't track individual crew
    upgrades: [], // NPCs don't have upgrades for now
    locationId: selectedLocation.id,
    docked: true,
    travelRoute: undefined,
  };

  // Give traders some starting cargo
  if (npcType === NPC_TYPES.TRADER) {
    giveStartingCargo(ship, state, selectedLocation.id, rng);
  }

  return ship;
}

/**
 * Select NPC type based on location characteristics
 */
function selectNPCType(location: typeof DEFAULT_LOCATIONS[0], rng: SeededRandom): string {
  // High-law locations spawn patrols
  if (location.lawLevel >= 4 && rng.next() < 0.3) {
    return NPC_TYPES.PATROL;
  }

  // Most NPCs are traders
  return NPC_TYPES.TRADER;
}

// Import location type from data loader for reference
type DEFAULT_LOCATIONS = import('../data/loader.js').DEFAULT_LOCATIONS;

/**
 * Select an appropriate ship class for the NPC type
 */
function selectShipClass(
  state: GameState,
  npcType: string,
  rng: SeededRandom
): typeof state.shipClasses[string] {
  const classes = Object.values(state.shipClasses);

  // Traders prefer cargo ships
  if (npcType === NPC_TYPES.TRADER) {
    const cargoShips = classes.filter((c) => c.cargoCapacity >= 50);
    if (cargoShips.length > 0) {
      return rng.pick(cargoShips);
    }
  }

  // Patrols prefer faster ships
  if (npcType === NPC_TYPES.PATROL) {
    const fastShips = classes.filter((c) => c.speed >= 1.0);
    if (fastShips.length > 0) {
      return rng.pick(fastShips);
    }
  }

  // Default to random ship class
  return rng.pick(classes);
}

/**
 * Generate a name for an NPC ship
 */
function generateNPCShipName(npcType: string, rng: SeededRandom): string {
  const traderNames = [
    'Wandering Star', 'Fortune Seeker', 'Trade Wind', 'Golden Horizon',
    'Merchant\'s Pride', 'Cargo Runner', 'Swift Profit', 'Star Hauler',
    'Desert Rose', 'Silk Road', 'Spice Runner', 'Pearl Diver',
  ];

  const patrolNames = [
    'Legion Scout', 'Watchful Eye', 'Iron Guard', 'Law\'s Reach',
    'Vigilant', 'Sentinel', 'Peacekeeper', 'Order\'s Hand',
  ];

  const names = npcType === NPC_TYPES.PATROL ? patrolNames : traderNames;
  return rng.pick(names);
}

/**
 * Give an NPC trader some starting cargo
 */
function giveStartingCargo(
  ship: Ship,
  state: GameState,
  locationId: LocationId,
  rng: SeededRandom
): void {
  const location = state.locations[locationId];
  const exports = location.marketModifiers.exports;

  if (exports.length === 0) return;

  // Pick 1-3 commodities to carry
  const numCommodities = rng.int(1, Math.min(3, exports.length));
  const selectedCommodities = rng.shuffle([...exports]).slice(0, numCommodities);

  for (const commodityId of selectedCommodities) {
    const commodity = state.commodities[commodityId];
    if (!commodity) continue;

    // Fill 30-70% of remaining cargo space
    const availableSpace = ship.cargo.capacity - ship.cargo.used;
    const maxUnits = Math.floor(availableSpace / commodity.volumePerUnit);
    const fillRatio = 0.3 + rng.next() * 0.4;
    const quantity = Math.floor(maxUnits * fillRatio);

    if (quantity > 0) {
      const price = state.markets.prices[locationId][commodityId] ?? commodity.basePrice;

      ship.cargo.items.push({
        commodityId,
        quantity,
        purchasePrice: price,
        purchaseLocation: locationId,
      });
      ship.cargo.used += quantity * commodity.volumePerUnit;
    }
  }
}

// ============================================================================
// NPC TICK BEHAVIOR
// ============================================================================

/**
 * Process one hour of NPC simulation
 */
export function tickNPCShips(state: GameState, rng: SeededRandom): LogEntry[] {
  const logs: LogEntry[] = [];

  // Maybe spawn a new NPC
  const newNPC = maybeSpawnNPC(state, rng);
  if (newNPC) {
    state.npcShips[newNPC.id] = newNPC;
  }

  // Process each NPC
  for (const npc of Object.values(state.npcShips)) {
    // Advance travel if in transit
    if (npc.travelRoute) {
      if (state.time >= npc.travelRoute.arrivesAt) {
        completeNPCTravel(npc, state, logs);
      }
    } else if (npc.docked) {
      // Make decisions while docked
      processDockedNPC(npc, state, rng, logs);
    }
  }

  // Clean up: remove NPCs that are stranded (no fuel, no credits equivalent)
  cleanupNPCs(state);

  return logs;
}

/**
 * Complete NPC travel and dock at destination
 */
function completeNPCTravel(npc: Ship, state: GameState, logs: LogEntry[]): void {
  if (!npc.travelRoute) return;

  const destination = npc.travelRoute.to;
  npc.locationId = destination;
  npc.travelRoute = undefined;
  npc.docked = true;
}

/**
 * Process a docked NPC's decisions
 */
function processDockedNPC(
  npc: Ship,
  state: GameState,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!npc.locationId) return;

  // Traders try to trade, then travel
  if (npc.ownerId.startsWith(NPC_TYPES.TRADER)) {
    // Try to sell cargo
    if (npc.cargo.items.length > 0 && rng.next() < DECISION.TRADE) {
      npcSellCargo(npc, state, rng, logs);
    }

    // Try to buy cargo
    if (npc.cargo.used < npc.cargo.capacity * 0.9 && rng.next() < DECISION.TRADE) {
      npcBuyCargo(npc, state, rng, logs);
    }

    // Maybe travel to new location
    if (rng.next() < DECISION.TRAVEL) {
      npcStartTravel(npc, state, rng, logs);
    }
  }

  // Patrols mostly travel around
  if (npc.ownerId.startsWith(NPC_TYPES.PATROL)) {
    if (rng.next() < DECISION.TRAVEL * 2) { // Patrols are more mobile
      npcStartTravel(npc, state, rng, logs);
    }
  }
}

/**
 * NPC sells cargo at current location
 */
function npcSellCargo(
  npc: Ship,
  state: GameState,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!npc.locationId) return;
  const locationId = npc.locationId;
  const location = state.locations[locationId];

  // Sell items that are imports at this location (good prices)
  for (const item of [...npc.cargo.items]) {
    if (location.marketModifiers.imports.includes(item.commodityId)) {
      const commodity = state.commodities[item.commodityId];
      if (!commodity) continue;

      // Sell all of this commodity
      const volumeReleased = commodity.volumePerUnit * item.quantity;
      npc.cargo.used -= volumeReleased;
      npc.cargo.items = npc.cargo.items.filter((i) => i.commodityId !== item.commodityId);

      // Impact market: increase supply, lower price
      adjustMarketFromNPCTrade(state, locationId, item.commodityId, item.quantity, 'sell');
    }
  }
}

/**
 * NPC buys cargo at current location
 */
function npcBuyCargo(
  npc: Ship,
  state: GameState,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!npc.locationId) return;
  const locationId = npc.locationId;
  const location = state.locations[locationId];

  // Buy exports (cheap here)
  const exports = location.marketModifiers.exports.filter((c) => !state.commodities[c]?.illegal);
  if (exports.length === 0) return;

  const commodityId = rng.pick(exports);
  const commodity = state.commodities[commodityId];
  if (!commodity) return;

  // Calculate how much to buy
  const availableSpace = npc.cargo.capacity - npc.cargo.used;
  const maxUnits = Math.floor(availableSpace / commodity.volumePerUnit);
  const quantity = rng.int(1, Math.max(1, Math.floor(maxUnits * 0.5)));

  if (quantity <= 0) return;

  const price = state.markets.prices[locationId][commodityId] ?? commodity.basePrice;

  // Add to cargo
  const existing = npc.cargo.items.find((i) => i.commodityId === commodityId);
  if (existing) {
    existing.quantity += quantity;
    existing.purchasePrice = (existing.purchasePrice + price) / 2;
  } else {
    npc.cargo.items.push({
      commodityId,
      quantity,
      purchasePrice: price,
      purchaseLocation: locationId,
    });
  }
  npc.cargo.used += quantity * commodity.volumePerUnit;

  // Impact market: decrease supply, raise price
  adjustMarketFromNPCTrade(state, locationId, commodityId, quantity, 'buy');
}

/**
 * Adjust market prices based on NPC trading
 */
function adjustMarketFromNPCTrade(
  state: GameState,
  locationId: LocationId,
  commodityId: CommodityId,
  quantity: number,
  action: 'buy' | 'sell'
): void {
  const commodity = state.commodities[commodityId];
  if (!commodity) return;

  const currentPrice = state.markets.prices[locationId][commodityId];
  if (!currentPrice) return;

  // Impact is proportional to quantity and commodity base price
  // Large trades have more impact
  const impactFactor = Math.min(0.1, quantity * 0.002); // Max 10% change

  if (action === 'buy') {
    // Buying decreases supply, increases price
    state.markets.prices[locationId][commodityId] = Math.round(
      currentPrice * (1 + impactFactor)
    );
    state.markets.supply[locationId][commodityId] = Math.max(
      0.1,
      (state.markets.supply[locationId][commodityId] ?? 0.5) - impactFactor
    );
  } else {
    // Selling increases supply, decreases price
    state.markets.prices[locationId][commodityId] = Math.round(
      currentPrice * (1 - impactFactor)
    );
    state.markets.supply[locationId][commodityId] = Math.min(
      0.9,
      (state.markets.supply[locationId][commodityId] ?? 0.5) + impactFactor
    );
  }
}

/**
 * NPC starts traveling to a new location
 */
function npcStartTravel(
  npc: Ship,
  state: GameState,
  rng: SeededRandom,
  logs: LogEntry[]
): void {
  if (!npc.locationId) return;

  // Find available routes
  const routes = state.routes.filter(
    (r) => r.from === npc.locationId || r.to === npc.locationId
  );

  if (routes.length === 0) return;

  // Pick a route, prefer routes to locations with good trade
  const route = selectTravelRoute(npc, routes, state, rng);
  if (!route) return;

  const destination = route.from === npc.locationId ? route.to : route.from;

  // Check fuel
  if (npc.fuel < route.fuelCost) {
    // Refuel (NPCs get free fuel for simplicity)
    const shipClass = state.shipClasses[npc.classId];
    npc.fuel = shipClass?.fuelCapacity ?? 10;
  }

  // Get ship speed
  const shipClass = state.shipClasses[npc.classId];
  const travelHours = Math.round(route.baseHours / (shipClass?.speed ?? 1));

  // Start travel
  npc.fuel -= route.fuelCost;
  npc.docked = false;
  npc.travelRoute = {
    from: npc.locationId,
    to: destination,
    departedAt: state.time,
    arrivesAt: state.time + travelHours,
  };
  npc.locationId = null;
}

/**
 * Select a travel route for an NPC based on their cargo and goals
 */
function selectTravelRoute(
  npc: Ship,
  routes: TravelRoute[],
  state: GameState,
  rng: SeededRandom
): TravelRoute | null {
  // Weight routes by potential profit
  const weights: number[] = [];

  for (const route of routes) {
    let weight = 1;
    const destination = route.from === npc.locationId ? route.to : route.from;
    const location = state.locations[destination];

    // Traders prefer to go where their cargo is imported
    if (npc.ownerId.startsWith(NPC_TYPES.TRADER)) {
      for (const item of npc.cargo.items) {
        if (location.marketModifiers.imports.includes(item.commodityId)) {
          weight += 5;
        }
      }
      // If no cargo, prefer locations with exports
      if (npc.cargo.items.length === 0) {
        weight += location.marketModifiers.exports.length;
      }
    }

    // Patrols prefer high-law areas
    if (npc.ownerId.startsWith(NPC_TYPES.PATROL)) {
      weight += location.lawLevel;
    }

    weights.push(weight);
  }

  // Weighted random selection
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight === 0) return rng.pick(routes);

  let roll = rng.next() * totalWeight;
  for (let i = 0; i < routes.length; i++) {
    roll -= weights[i];
    if (roll <= 0) {
      return routes[i];
    }
  }

  return routes[routes.length - 1];
}

/**
 * Remove stranded or unnecessary NPCs
 */
function cleanupNPCs(state: GameState): void {
  const npcIds = Object.keys(state.npcShips);

  // Keep NPC count reasonable
  if (npcIds.length > MAX_NPC_SHIPS) {
    // Remove oldest docked NPCs
    const dockedNPCs = npcIds
      .filter((id) => state.npcShips[id].docked)
      .sort((a, b) => {
        // Sort by ship ID (older IDs first)
        return a.localeCompare(b);
      });

    const toRemove = dockedNPCs.slice(0, npcIds.length - MAX_NPC_SHIPS);
    for (const id of toRemove) {
      delete state.npcShips[id];
    }
  }
}

// ============================================================================
// EXPORTS
// ============================================================================

export {
  MAX_NPC_SHIPS,
  SPAWN_PROBABILITY,
  NPC_TYPES,
};
