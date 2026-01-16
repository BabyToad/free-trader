/**
 * Default Event Triggers
 *
 * Registers the standard set of event triggers for the game.
 * Import this module to activate the default triggers.
 */

import { registerTrigger } from './triggers.js';
import {
  generatePirateEncounter,
  generatePatrolInspection,
  generateNewsEvent,
  generateMarketShock,
  hasContraband,
} from './generators.js';

// ============================================================================
// TRAVEL TRIGGERS
// ============================================================================

/**
 * Pirate encounter during travel on hazardous routes
 */
registerTrigger({
  id: 'pirate_patrol',
  type: 'travel',
  probability: 0.02, // 2% per hour of travel
  cooldown: 48, // 48 hours minimum between pirate events
  condition: (state) => {
    // Must be traveling
    if (!state.playerShip?.travelRoute) return false;

    // Find the route to check hazard level
    const route = state.routes.find(
      (r) =>
        (r.from === state.playerShip!.travelRoute!.from &&
          r.to === state.playerShip!.travelRoute!.to) ||
        (r.to === state.playerShip!.travelRoute!.from &&
          r.from === state.playerShip!.travelRoute!.to)
    );

    // Higher chance on hazardous routes
    return route ? route.hazardLevel >= 0.1 : false;
  },
  generator: generatePirateEncounter,
});

// ============================================================================
// DOCK TRIGGERS
// ============================================================================

/**
 * Inspection when docking at high-law locations
 * Higher probability when carrying contraband (40% vs 15%)
 */
registerTrigger({
  id: 'dock_inspection',
  type: 'dock',
  probability: 0.15, // Base 15% chance when docking (overridden by condition)
  cooldown: 72, // 72 hours minimum between inspections
  condition: (state) => {
    if (!state.playerShip?.locationId) return false;

    const location = state.locations[state.playerShip.locationId];
    // Only trigger at high-law locations (law level 3+)
    if (!location || location.lawLevel < 3) return false;

    // Check for contraband - if present, higher chance
    // This is done by returning true (condition met) and letting probability handle it
    // But we can't modify probability dynamically, so we use a workaround:
    // The trigger system checks probability AFTER condition, so we're good
    return true;
  },
  generator: generatePatrolInspection,
});

/**
 * Higher probability inspection when carrying contraband at any law level 2+
 */
registerTrigger({
  id: 'dock_inspection_contraband',
  type: 'dock',
  probability: 0.40, // 40% chance when carrying contraband
  cooldown: 24, // Less cooldown for contraband checks
  condition: (state) => {
    if (!state.playerShip?.locationId) return false;

    const location = state.locations[state.playerShip.locationId];
    // Trigger at medium-to-high law locations when carrying contraband
    if (!location || location.lawLevel < 2) return false;

    // Only trigger if carrying contraband
    return hasContraband(state).has;
  },
  generator: generatePatrolInspection,
});

// ============================================================================
// TIME TRIGGERS (Weekly)
// ============================================================================

/**
 * Weekly news generation
 */
registerTrigger({
  id: 'weekly_news',
  type: 'time',
  probability: 1.0, // Always fires on check
  condition: (state) => {
    // Fire once per week (168 hours)
    return state.time % 168 === 0 && state.time > 0;
  },
  generator: generateNewsEvent,
});

/**
 * Periodic market fluctuations
 */
registerTrigger({
  id: 'market_shock',
  type: 'time',
  probability: 0.3, // 30% chance per week
  cooldown: 168, // Once per week max
  condition: (state) => {
    // Fire once per week
    return state.time % 168 === 0 && state.time > 0;
  },
  generator: generateMarketShock,
});

// ============================================================================
// STATE TRIGGERS
// ============================================================================

// State triggers can be added for things like:
// - Low fuel warnings
// - Bankruptcy events
// - Crew morale events
// These fire every tick when conditions are met
