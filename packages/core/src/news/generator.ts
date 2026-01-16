/**
 * News Generation
 *
 * Generates sector news that affects markets, routes, and gameplay.
 */

import type {
  GameState,
  NewsHeadline,
  NewsType,
  NewsEffect,
} from '../types.js';
import { SeededRandom } from '../utils/random.js';

// ============================================================================
// CONSTANTS
// ============================================================================

/** News templates for title generation */
const NEWS_TEMPLATES: Record<NewsType, { titles: string[]; descriptions: string[] }> = {
  market: {
    titles: [
      '{commodity} Shortage in {location}!',
      '{commodity} Surplus Floods {location}',
      '{location} Markets in Turmoil',
      'Trade Boom: {commodity} Prices Soar',
      '{commodity} Supply Chain Disruption',
    ],
    descriptions: [
      'Local supply of {commodity} has dropped significantly, causing prices to rise.',
      'An oversupply of {commodity} has driven prices down at {location}.',
      'Market volatility at {location} affects all commodity prices.',
      'Increased demand for {commodity} is driving up prices across the sector.',
      'Shipping delays have disrupted {commodity} deliveries to {location}.',
    ],
  },
  faction: {
    titles: [
      '{faction1} Tensions Rise with {faction2}',
      '{faction1} Expands Operations',
      'New Trade Agreement: {faction1}',
      '{faction1} Increases Patrols',
      'Diplomatic Incident: {faction1}',
    ],
    descriptions: [
      'Relations between {faction1} and {faction2} have deteriorated.',
      '{faction1} has expanded their trading presence in the region.',
      'A new agreement promises increased trade opportunities with {faction1}.',
      '{faction1} security forces have increased their presence.',
      'A diplomatic incident may affect relations with {faction1}.',
    ],
  },
  discovery: {
    titles: [
      'New Trade Route Discovered',
      'Pretech Cache Found Near {location}',
      'Resource Deposit Located',
      'Salvage Operation Opportunity',
      'New Market Opens at {location}',
    ],
    descriptions: [
      'Explorers have mapped a new route that could reduce travel times.',
      'Pretech artifacts have been found in the {location} region.',
      'A new resource deposit could increase local production.',
      'Valuable salvage has been reported in the area.',
      'New trading facilities have opened at {location}.',
    ],
  },
  conflict: {
    titles: [
      'Pirate Activity Increases Near {location}',
      'Blockade at {location} Jump Point',
      'Military Exercises Disrupt Travel',
      'Hostile Forces Spotted',
      'Travel Advisory: {location} Route',
    ],
    descriptions: [
      'Pirate raids have increased along routes to {location}.',
      'A blockade is affecting traffic near {location}.',
      'Military exercises are causing delays for civilian traffic.',
      'Reports of hostile ships have traders on alert.',
      'Travelers are advised to exercise caution on the {location} route.',
    ],
  },
  political: {
    titles: [
      '{faction1} Bans Traders from {faction2}',
      'New Tariffs Announced',
      'Trade Embargo: {location}',
      'Regulatory Changes at {location}',
      'Political Upheaval Affects Trade',
    ],
    descriptions: [
      '{faction1} has imposed restrictions on {faction2} traders.',
      'New tariffs are expected to affect commodity prices.',
      'An embargo is limiting trade at {location}.',
      'New regulations are changing trading conditions at {location}.',
      'Political instability may disrupt normal trading operations.',
    ],
  },
};

/** Effect duration ranges in hours */
const EFFECT_DURATION = {
  min: 168,  // 1 week
  max: 336,  // 2 weeks
};

// ============================================================================
// NEWS GENERATION
// ============================================================================

/**
 * Generate news headlines for the week
 */
export function generateWeeklyNews(
  state: GameState,
  rng: SeededRandom
): NewsHeadline[] {
  const count = rng.int(2, 5);
  const headlines: NewsHeadline[] = [];

  for (let i = 0; i < count; i++) {
    const headline = generateHeadline(state, rng);
    if (headline) {
      headlines.push(headline);
    }
  }

  return headlines;
}

/**
 * Generate a single news headline
 */
function generateHeadline(
  state: GameState,
  rng: SeededRandom
): NewsHeadline | null {
  // Select news type with weights
  const type = selectNewsType(rng);

  // Generate ID
  const id = `news_${state.time}_${rng.int(1000, 9999)}`;

  // Generate based on type
  switch (type) {
    case 'market':
      return generateMarketNews(state, id, rng);
    case 'faction':
      return generateFactionNews(state, id, rng);
    case 'discovery':
      return generateDiscoveryNews(state, id, rng);
    case 'conflict':
      return generateConflictNews(state, id, rng);
    case 'political':
      return generatePoliticalNews(state, id, rng);
    default:
      return null;
  }
}

/**
 * Select news type with weighted probability
 */
function selectNewsType(rng: SeededRandom): NewsType {
  const weights: { type: NewsType; weight: number }[] = [
    { type: 'market', weight: 35 },
    { type: 'faction', weight: 20 },
    { type: 'conflict', weight: 20 },
    { type: 'political', weight: 15 },
    { type: 'discovery', weight: 10 },
  ];

  const total = weights.reduce((sum, w) => sum + w.weight, 0);
  let roll = rng.next() * total;

  for (const { type, weight } of weights) {
    roll -= weight;
    if (roll <= 0) {
      return type;
    }
  }

  return 'market';
}

// ============================================================================
// TYPE-SPECIFIC GENERATORS
// ============================================================================

function generateMarketNews(
  state: GameState,
  id: string,
  rng: SeededRandom
): NewsHeadline {
  const locationId = rng.pick(Object.keys(state.locations));
  const commodityId = rng.pick(Object.keys(state.commodities));

  const location = state.locations[locationId];
  const commodity = state.commodities[commodityId];

  const template = NEWS_TEMPLATES.market;
  const title = rng.pick(template.titles)
    .replace('{commodity}', commodity.name)
    .replace('{location}', location.name);
  const description = rng.pick(template.descriptions)
    .replace(/{commodity}/g, commodity.name)
    .replace(/{location}/g, location.name);

  // Price effect: 0.7-1.3 multiplier
  const priceMultiplier = 0.7 + rng.next() * 0.6;
  const effectDuration = rng.int(EFFECT_DURATION.min, EFFECT_DURATION.max);

  const effects: NewsEffect[] = [
    {
      type: 'price_modifier',
      target: `${locationId}:${commodityId}`,
      value: priceMultiplier,
      expiresAt: state.time + effectDuration,
    },
  ];

  return {
    id,
    type: 'market',
    title,
    description,
    publishedAt: state.time,
    expiresAt: state.time + effectDuration,
    locationId,
    commodityId,
    effects,
  };
}

function generateFactionNews(
  state: GameState,
  id: string,
  rng: SeededRandom
): NewsHeadline {
  const factionIds = Object.keys(state.factions);
  const factionId = rng.pick(factionIds);
  const faction = state.factions[factionId];

  // Sometimes involve a second faction
  const secondFactionId = rng.next() > 0.5
    ? rng.pick(factionIds.filter(f => f !== factionId))
    : undefined;
  const secondFaction = secondFactionId ? state.factions[secondFactionId] : undefined;

  const template = NEWS_TEMPLATES.faction;
  let title = rng.pick(template.titles);
  let description = rng.pick(template.descriptions);

  title = title.replace('{faction1}', faction.name);
  description = description.replace(/{faction1}/g, faction.name);

  if (secondFaction) {
    title = title.replace('{faction2}', secondFaction.name);
    description = description.replace(/{faction2}/g, secondFaction.name);
  } else {
    title = title.replace(' with {faction2}', '');
    description = description.replace(/ and {faction2}| with {faction2}/g, '');
  }

  const effectDuration = rng.int(EFFECT_DURATION.min, EFFECT_DURATION.max);

  return {
    id,
    type: 'faction',
    title,
    description,
    publishedAt: state.time,
    expiresAt: state.time + effectDuration,
    factionId,
    effects: [], // Faction news doesn't always have direct effects
  };
}

function generateDiscoveryNews(
  state: GameState,
  id: string,
  rng: SeededRandom
): NewsHeadline {
  const locationId = rng.pick(Object.keys(state.locations));
  const location = state.locations[locationId];

  const template = NEWS_TEMPLATES.discovery;
  const title = rng.pick(template.titles).replace('{location}', location.name);
  const description = rng.pick(template.descriptions).replace(/{location}/g, location.name);

  const effectDuration = rng.int(EFFECT_DURATION.min, EFFECT_DURATION.max);

  return {
    id,
    type: 'discovery',
    title,
    description,
    publishedAt: state.time,
    expiresAt: state.time + effectDuration,
    locationId,
    effects: [], // Discovery news creates opportunities, not direct effects
  };
}

function generateConflictNews(
  state: GameState,
  id: string,
  rng: SeededRandom
): NewsHeadline {
  const locationId = rng.pick(Object.keys(state.locations));
  const location = state.locations[locationId];

  const template = NEWS_TEMPLATES.conflict;
  const title = rng.pick(template.titles).replace('{location}', location.name);
  const description = rng.pick(template.descriptions).replace(/{location}/g, location.name);

  const effectDuration = rng.int(EFFECT_DURATION.min, EFFECT_DURATION.max);

  // Find routes involving this location
  const affectedRoutes = state.routes.filter(
    r => r.from === locationId || r.to === locationId
  );

  const effects: NewsEffect[] = [];

  // Increase hazard on affected routes
  if (affectedRoutes.length > 0) {
    const route = rng.pick(affectedRoutes);
    const routeId = `${route.from}-${route.to}`;
    const hazardIncrease = 0.1 + rng.next() * 0.2; // 10-30% increase

    effects.push({
      type: 'route_hazard',
      target: routeId,
      value: hazardIncrease,
      expiresAt: state.time + effectDuration,
      routeId,
    });
  }

  return {
    id,
    type: 'conflict',
    title,
    description,
    publishedAt: state.time,
    expiresAt: state.time + effectDuration,
    locationId,
    effects,
  };
}

function generatePoliticalNews(
  state: GameState,
  id: string,
  rng: SeededRandom
): NewsHeadline {
  const factionIds = Object.keys(state.factions);
  const factionId = rng.pick(factionIds);
  const faction = state.factions[factionId];

  const locationId = rng.pick(Object.keys(state.locations));
  const location = state.locations[locationId];

  // Sometimes involve a second faction
  const secondFactionId = rng.next() > 0.6
    ? rng.pick(factionIds.filter(f => f !== factionId))
    : undefined;
  const secondFaction = secondFactionId ? state.factions[secondFactionId] : undefined;

  const template = NEWS_TEMPLATES.political;
  let title = rng.pick(template.titles);
  let description = rng.pick(template.descriptions);

  title = title.replace('{faction1}', faction.name)
    .replace('{location}', location.name);
  description = description.replace(/{faction1}/g, faction.name)
    .replace(/{location}/g, location.name);

  if (secondFaction) {
    title = title.replace('{faction2}', secondFaction.name);
    description = description.replace(/{faction2}/g, secondFaction.name);
  } else {
    title = title.replace(' from {faction2}', '');
    description = description.replace(/ from {faction2}| on {faction2}/g, '');
  }

  const effectDuration = rng.int(EFFECT_DURATION.min, EFFECT_DURATION.max);

  return {
    id,
    type: 'political',
    title,
    description,
    publishedAt: state.time,
    expiresAt: state.time + effectDuration,
    factionId,
    locationId,
    effects: [], // Political news doesn't always have direct effects
  };
}
