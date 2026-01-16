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
} from './data/loader.js';
