/**
 * Mission Generation
 *
 * Generates missions based on location, faction, and player reputation.
 */

import type {
  GameState,
  LocationId,
  FactionId,
  Mission,
  MissionType,
  CommodityId,
} from '../types.js';
import { SeededRandom } from '../utils/random.js';

// ============================================================================
// CONSTANTS
// ============================================================================

/** Mission templates for title generation */
const MISSION_TEMPLATES: Record<MissionType, { titles: string[]; descriptions: string[] }> = {
  cargo_delivery: {
    titles: [
      'Cargo Shipment to {destination}',
      'Urgent Delivery Required',
      'Commercial Freight Run',
      'Supply Chain Delivery',
      'Trade Goods Transport',
    ],
    descriptions: [
      'Transport {quantity} units of {commodity} to {destination}.',
      'A merchant needs {commodity} delivered to {destination} urgently.',
      'Standard cargo run: {quantity} {commodity} to {destination}.',
    ],
  },
  smuggling_run: {
    titles: [
      'Discreet Delivery',
      'Off-the-Books Shipment',
      'Private Cargo Transfer',
      'Special Handling Required',
      'Confidential Transport',
    ],
    descriptions: [
      'Transport {quantity} units of {commodity} to {destination}. Avoid inspections.',
      'A discrete shipment of {commodity} needs to reach {destination}.',
      'No questions asked: deliver {quantity} {commodity} to {destination}.',
    ],
  },
  passenger_transport: {
    titles: [
      'VIP Transport to {destination}',
      'Passenger Escort',
      'Diplomatic Courier',
      'Executive Travel',
      'Priority Passenger',
    ],
    descriptions: [
      'Transport a VIP safely to {destination}.',
      'An important figure requires discreet passage to {destination}.',
      'Escort a passenger to {destination}. Comfort and speed preferred.',
    ],
  },
  courier: {
    titles: [
      'Data Packet Delivery',
      'Secure Information Transfer',
      'Priority Courier Run',
      'Time-Sensitive Documents',
      'Encrypted Data Delivery',
    ],
    descriptions: [
      'Deliver a sealed data packet to {destination}.',
      'Time-sensitive information must reach {destination}.',
      'Secure courier mission to {destination}.',
    ],
  },
  salvage: {
    titles: [
      'Salvage Recovery Operation',
      'Wreck Retrieval',
      'Lost Cargo Recovery',
      'Debris Field Pickup',
      'Emergency Salvage',
    ],
    descriptions: [
      'Retrieve {quantity} units of {commodity} from salvage coordinates.',
      'A ship was lost. Recover {commodity} from the debris.',
      'Salvage mission: recover valuable cargo from a wreck site.',
    ],
  },
};

/** Reputation thresholds for mission access */
const REP_THRESHOLDS = {
  HOSTILE: -50,      // No missions
  NEUTRAL_LOW: 0,    // Basic cargo only
  NEUTRAL: 25,       // + Courier, passenger
  FRIENDLY: 50,      // + Smuggling (if criminal)
  ALLIED: 75,        // Full access, better rewards
};

// ============================================================================
// MISSION GENERATION
// ============================================================================

/**
 * Generate missions for all locations (called weekly)
 */
export function generateAllMissions(
  state: GameState,
  rng: SeededRandom
): Record<LocationId, Mission[]> {
  const missions: Record<LocationId, Mission[]> = {};

  for (const location of Object.values(state.locations)) {
    const locationMissions = generateMissionsForLocation(state, location.id, rng);
    if (locationMissions.length > 0) {
      missions[location.id] = locationMissions;
    }
  }

  return missions;
}

/**
 * Generate missions for a specific location
 */
export function generateMissionsForLocation(
  state: GameState,
  locationId: LocationId,
  rng: SeededRandom
): Mission[] {
  const location = state.locations[locationId];
  if (!location) return [];

  const faction = state.factions[location.dominantFaction];
  if (!faction) return [];

  // Generate 2-4 missions per location
  const count = rng.int(2, 4);
  const missions: Mission[] = [];

  for (let i = 0; i < count; i++) {
    const mission = generateMission(state, locationId, faction.id, rng);
    if (mission) {
      missions.push(mission);
    }
  }

  return missions;
}

/**
 * Generate a single mission
 */
function generateMission(
  state: GameState,
  origin: LocationId,
  factionId: FactionId,
  rng: SeededRandom
): Mission | null {
  // Select mission type
  const type = selectMissionType(state, factionId, rng);

  // Select destination (different from origin)
  const destination = selectDestination(state, origin, rng);
  if (!destination) return null;

  // Calculate distance for rewards and deadline
  const route = state.routes.find(
    r => (r.from === origin && r.to === destination) ||
         (r.to === origin && r.from === destination)
  );
  const distance = route?.baseHours ?? 48;

  // Generate cargo requirements for cargo missions
  let cargo: { commodityId: CommodityId; quantity: number } | undefined;
  if (type === 'cargo_delivery' || type === 'smuggling_run' || type === 'salvage') {
    cargo = generateCargo(state, origin, type, rng);
    if (!cargo) return null;
  }

  // Calculate rewards
  const reward = calculateReward(type, distance, rng);

  // Calculate deadline (2x travel time + 24h buffer, minimum 72 hours)
  const deadline = state.time + Math.max(72, distance * 2 + 24);
  const expiresFromBoardAt = state.time + 168; // 1 week

  // Generate mission ID
  const missionId = `mission_${state.time}_${rng.int(1000, 9999)}`;

  // Generate title and description
  const { title, description } = generateMissionText(
    type,
    destination,
    cargo,
    state,
    rng
  );

  return {
    id: missionId,
    type,
    factionId,
    title,
    description,
    origin,
    destination,
    cargo,
    offeredAt: state.time,
    deadline,
    expiresFromBoardAt,
    reward,
    status: 'available',
  };
}

/**
 * Select mission type based on faction and randomness
 */
function selectMissionType(
  state: GameState,
  factionId: FactionId,
  rng: SeededRandom
): MissionType {
  const faction = state.factions[factionId];
  const isCriminal = faction?.type === 'criminal' || faction?.type === 'pirate';

  // Weight mission types
  const weights: { type: MissionType; weight: number }[] = [
    { type: 'cargo_delivery', weight: 40 },
    { type: 'courier', weight: 25 },
    { type: 'passenger_transport', weight: 15 },
    { type: 'salvage', weight: 10 },
    { type: 'smuggling_run', weight: isCriminal ? 20 : 5 },
  ];

  const totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
  let roll = rng.next() * totalWeight;

  for (const { type, weight } of weights) {
    roll -= weight;
    if (roll <= 0) {
      return type;
    }
  }

  return 'cargo_delivery';
}

/**
 * Select a destination different from origin
 */
function selectDestination(
  state: GameState,
  origin: LocationId,
  rng: SeededRandom
): LocationId | null {
  // Find connected locations via routes
  const connectedLocations = state.routes
    .filter(r => r.from === origin || r.to === origin)
    .map(r => r.from === origin ? r.to : r.from)
    .filter(id => id !== origin);

  if (connectedLocations.length === 0) {
    // Fall back to any location
    const allLocations = Object.keys(state.locations).filter(id => id !== origin);
    if (allLocations.length === 0) return null;
    return rng.pick(allLocations);
  }

  return rng.pick(connectedLocations);
}

/**
 * Generate cargo requirements for a mission
 */
function generateCargo(
  state: GameState,
  origin: LocationId,
  type: MissionType,
  rng: SeededRandom
): { commodityId: CommodityId; quantity: number } | null {
  const location = state.locations[origin];
  const commodityIds = Object.keys(state.commodities);

  if (type === 'smuggling_run') {
    // Prefer illegal commodities
    const illegalCommodities = commodityIds.filter(
      id => state.commodities[id].illegal
    );
    if (illegalCommodities.length > 0) {
      const commodityId = rng.pick(illegalCommodities);
      const quantity = rng.int(5, 20);
      return { commodityId, quantity };
    }
    // Fall back to any commodity with "discreet" handling
    const commodityId = rng.pick(commodityIds);
    const quantity = rng.int(5, 15);
    return { commodityId, quantity };
  }

  // Prefer exports from origin location for cargo delivery
  const exports = location?.marketModifiers.exports ?? [];
  const commodityPool = exports.length > 0
    ? exports.filter(id => !state.commodities[id]?.illegal)
    : commodityIds.filter(id => !state.commodities[id]?.illegal);

  if (commodityPool.length === 0) return null;

  const commodityId = rng.pick(commodityPool);
  const quantity = type === 'salvage'
    ? rng.int(3, 10)  // Smaller salvage quantities
    : rng.int(10, 50); // Larger cargo deliveries

  return { commodityId, quantity };
}

/**
 * Calculate mission rewards
 */
function calculateReward(
  type: MissionType,
  distance: number,
  rng: SeededRandom
): { credits: number; reputation: number } {
  // Base pay by mission type
  const basePay: Record<MissionType, number> = {
    cargo_delivery: 500,
    smuggling_run: 1500,
    passenger_transport: 800,
    courier: 200,
    salvage: 700,
  };

  let credits = basePay[type] ?? 500;

  // Distance bonus
  credits += distance * 15;

  // Randomize ±20%
  credits *= 0.8 + rng.next() * 0.4;

  // Reputation reward
  const reputation = Math.round(5 + distance / 20);

  return {
    credits: Math.round(credits),
    reputation,
  };
}

/**
 * Generate mission title and description
 */
function generateMissionText(
  type: MissionType,
  destination: LocationId,
  cargo: { commodityId: CommodityId; quantity: number } | undefined,
  state: GameState,
  rng: SeededRandom
): { title: string; description: string } {
  const template = MISSION_TEMPLATES[type];
  const destName = state.locations[destination]?.name ?? destination;
  const commodityName = cargo
    ? state.commodities[cargo.commodityId]?.name ?? cargo.commodityId
    : 'cargo';
  const quantity = cargo?.quantity ?? 0;

  // Select random title and description
  let title = rng.pick(template.titles);
  let description = rng.pick(template.descriptions);

  // Replace placeholders
  const replacements: Record<string, string> = {
    '{destination}': destName,
    '{commodity}': commodityName,
    '{quantity}': String(quantity),
  };

  for (const [placeholder, value] of Object.entries(replacements)) {
    title = title.replace(placeholder, value);
    description = description.replace(new RegExp(placeholder, 'g'), value);
  }

  return { title, description };
}
