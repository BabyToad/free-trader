/**
 * Free Trader - Core Package
 *
 * The heart of the game: simulation engine, types, data.
 */

// Types
export * from './types.js';

// Game Engine
export { Game } from './simulation/game.js';

// Utilities
export { SeededRandom, seedFromString } from './utils/random.js';

// Events
export * from './events/index.js';

// News
export * from './news/index.js';

// Data (for reference/customization)
export {
  DEFAULT_COMMODITIES,
  DEFAULT_SYSTEMS,
  DEFAULT_LOCATIONS,
  DEFAULT_ROUTES,
  DEFAULT_FACTIONS,
  DEFAULT_SHIP_CLASSES,
  DEFAULT_EXCHANGE_RATES,
  STARTING_CREDITS,
  FUEL_PRICE,
  REPAIR_COST_PER_HP,
  CREW_WAGES,
  HQ_COSTS,
  HQ_UPGRADE_PATH,
  HQ_BENEFITS,
  CAPTAIN_PROFIT_CUT,
  SHIP_RESALE_PERCENTAGE,
  // Credit system
  STARTING_CREDIT_SCORE,
  CREDIT_TIERS,
  CREDIT_SCORE_IMPACTS,
  CREDIT_SCORE_WEIGHTS,
  // Lending system
  DEFAULT_LENDERS,
  CREDIT_TIER_RATE_ADJUSTMENTS,
} from './data/loader.js';

// Fleet simulation
export { tickFleetShips, FLEET_EVENTS } from './simulation/fleet.js';

// Finance
export * from './finance/index.js';
