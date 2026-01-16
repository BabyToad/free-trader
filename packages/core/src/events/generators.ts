/**
 * Event Generators
 *
 * Factory functions to create different types of events.
 * These are called by triggers when their conditions are met.
 */

import type { GameEvent, GameState, EventEffect, EventChoice } from '../types.js';
import { SeededRandom } from '../utils/random.js';

// ============================================================================
// ID GENERATION
// ============================================================================

let eventCounter = 0;

/**
 * Generate a unique event ID
 */
export function generateEventId(type: string): string {
  return `${type}_${Date.now()}_${eventCounter++}`;
}

// ============================================================================
// ENCOUNTER GENERATORS
// ============================================================================

/**
 * Generate a pirate encounter during travel
 */
export function generatePirateEncounter(
  state: GameState,
  rng: SeededRandom
): GameEvent {
  const pirateNames = [
    'Corsair Patrol',
    'Raider Gang',
    'Void Wolves',
    'Shadow Fleet Scout',
    'Maelstrom Raiders',
  ];
  const pirateName = rng.pick(pirateNames);

  const tributeAmount = Math.round(500 + rng.next() * 1000);

  const choices: EventChoice[] = [
    {
      id: 'run',
      text: 'Attempt to run',
      effects: [
        { type: 'hull_damage', target: 'playerShip', value: rng.int(0, 5) },
      ],
      requirements: [],
    },
    {
      id: 'surrender_cargo',
      text: 'Surrender half cargo',
      effects: [
        { type: 'cargo_damage', target: 'playerShip', value: 50 }, // 50% cargo loss
      ],
      requirements: [],
    },
    {
      id: 'pay_tribute',
      text: `Pay tribute (${tributeAmount} CGC)`,
      effects: [
        { type: 'credits_change', target: 'player', value: -tributeAmount },
      ],
      requirements: [{ type: 'credits', target: 'player', minimum: tributeAmount }],
    },
  ];

  return {
    id: generateEventId('encounter'),
    type: 'encounter',
    title: pirateName,
    description: `A ${pirateName.toLowerCase()} vessel emerges from the sensor shadow of a nearby asteroid. They're hailing you - they want your cargo or credits.`,
    triggeredAt: state.time,
    expiresAt: state.time + 24, // 24 hours to respond
    effects: [], // Effects applied based on choice
    choices,
  };
}

/**
 * Check if player has contraband in cargo
 */
export function hasContraband(state: GameState): { has: boolean; items: string[] } {
  const contraband: string[] = [];
  if (state.playerShip) {
    for (const item of state.playerShip.cargo.items) {
      const commodity = state.commodities[item.commodityId];
      if (commodity?.illegal) {
        contraband.push(item.commodityId);
      }
    }
  }
  return { has: contraband.length > 0, items: contraband };
}

/**
 * Generate a patrol inspection during docking
 */
export function generatePatrolInspection(
  state: GameState,
  rng: SeededRandom
): GameEvent {
  const location = state.playerShip?.locationId
    ? state.locations[state.playerShip.locationId]
    : null;

  // Inspector type based on location's dominant faction
  const inspectorTypes = [
    '5th Legion patrol',
    'customs inspector',
    'station security',
    'faction patrol',
  ];
  const inspector = rng.pick(inspectorTypes);

  // Bribe amount scales with law level (higher law = more expensive bribe)
  const lawLevel = location?.lawLevel ?? 3;
  const baseBribe = 200 + lawLevel * 100;
  const bribeAmount = Math.round(baseBribe + rng.next() * 200);

  // Check if player has contraband
  const contrabandCheck = hasContraband(state);

  // Fine amount if caught with contraband
  const fineAmount = contrabandCheck.has ? 500 + lawLevel * 200 : 0;

  const choices: EventChoice[] = [
    {
      id: 'comply',
      text: 'Submit to inspection',
      // If no contraband, effects are empty. If contraband, will be handled specially
      effects: [],
      requirements: [],
    },
    {
      id: 'bribe',
      text: `Offer bribe (${bribeAmount} CGC)`,
      effects: [
        { type: 'credits_change', target: 'player', value: -bribeAmount },
      ],
      requirements: [{ type: 'credits', target: 'player', minimum: bribeAmount }],
    },
  ];

  // Store contraband info in event for later processing
  const description = contrabandCheck.has
    ? `A ${inspector} approaches your ship for a routine cargo inspection. You know you have contraband on board. How do you respond?`
    : `A ${inspector} approaches your ship for a routine cargo inspection. How do you respond?`;

  return {
    id: generateEventId('inspection'),
    type: 'encounter',
    title: 'Inspection',
    description,
    triggeredAt: state.time,
    expiresAt: state.time + 4, // 4 hours to respond (urgent)
    effects: [
      // Store metadata for inspection result processing
      { type: 'inspection_meta' as any, target: 'inspection', value: JSON.stringify({
        hasContraband: contrabandCheck.has,
        contrabandItems: contrabandCheck.items,
        fineAmount,
        lawLevel,
        dominantFaction: location?.dominantFaction,
      })},
    ],
    choices,
  };
}

// ============================================================================
// NEWS GENERATORS
// ============================================================================

/**
 * Generate sector news event (non-interactive)
 */
export function generateNewsEvent(
  state: GameState,
  rng: SeededRandom
): GameEvent {
  const newsTemplates = [
    {
      title: 'Trade Route Disruption',
      description: 'Increased pirate activity reported along major shipping lanes. Hazard levels elevated.',
      effects: [] as EventEffect[],
    },
    {
      title: 'Market Fluctuation',
      description: 'Commodity prices shifting as supply chains adapt to regional demands.',
      effects: [] as EventEffect[],
    },
    {
      title: 'Faction Tensions Rise',
      description: 'Political tensions between major powers affecting trade relationships.',
      effects: [] as EventEffect[],
    },
    {
      title: 'New Shipping Contracts',
      description: 'Several corporations announcing new bulk shipping opportunities.',
      effects: [] as EventEffect[],
    },
    {
      title: 'Station Maintenance',
      description: 'Scheduled maintenance at various stations may affect docking availability.',
      effects: [] as EventEffect[],
    },
  ];

  const news = rng.pick(newsTemplates);

  return {
    id: generateEventId('news'),
    type: 'news',
    title: news.title,
    description: news.description,
    triggeredAt: state.time,
    expiresAt: state.time + 168, // News expires after 1 week
    effects: news.effects,
    // No choices - news is informational only
  };
}

// ============================================================================
// MARKET GENERATORS
// ============================================================================

/**
 * Generate a market shock event
 */
export function generateMarketShock(
  state: GameState,
  rng: SeededRandom
): GameEvent {
  const commodityIds = Object.keys(state.commodities);
  const affectedCommodity = rng.pick(commodityIds);
  const commodity = state.commodities[affectedCommodity];

  const isShortage = rng.next() > 0.5;
  const priceChange = isShortage ? rng.int(10, 30) : rng.int(-30, -10);

  return {
    id: generateEventId('market'),
    type: 'market',
    title: isShortage ? `${commodity.name} Shortage` : `${commodity.name} Surplus`,
    description: isShortage
      ? `Supply disruptions have caused a shortage of ${commodity.name}. Prices are rising.`
      : `Oversupply of ${commodity.name} is driving prices down across the sector.`,
    triggeredAt: state.time,
    expiresAt: state.time + 72, // Market effects last 3 days
    effects: [
      {
        type: 'price_change',
        target: affectedCommodity,
        value: priceChange,
      },
    ],
    // No choices - market changes are automatic
  };
}
