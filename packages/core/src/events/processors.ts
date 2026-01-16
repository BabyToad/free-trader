/**
 * Event Processors
 *
 * Handles effect resolution and event lifecycle management.
 */

import type { GameState, EventEffect, GameEvent, LogEntry } from '../types.js';

// ============================================================================
// EFFECT RESOLUTION
// ============================================================================

/**
 * Apply an event effect to the game state
 */
export function applyEffect(state: GameState, effect: EventEffect): LogEntry | null {
  // Cast value to number for numeric effects
  const numValue = typeof effect.value === 'number' ? effect.value : Number(effect.value);

  switch (effect.type) {
    case 'credits_change':
      return applyCreditsChange(state, numValue);

    case 'hull_damage':
      return applyHullDamage(state, numValue);

    case 'cargo_damage':
      return applyCargoDamage(state, numValue);

    case 'reputation_change':
      return applyReputationChange(state, effect.target, numValue);

    case 'price_change':
      // Price changes are handled by market system
      return null;

    case 'crew_morale':
      // TODO: Implement crew morale system
      return null;

    default:
      // Unknown effect type - silently ignore
      return null;
  }
}

/**
 * Apply all effects from an event
 */
export function applyAllEffects(state: GameState, effects: EventEffect[]): LogEntry[] {
  const logs: LogEntry[] = [];

  for (const effect of effects) {
    const log = applyEffect(state, effect);
    if (log) {
      logs.push(log);
    }
  }

  return logs;
}

// ============================================================================
// SPECIFIC EFFECT HANDLERS
// ============================================================================

function applyCreditsChange(state: GameState, amount: number): LogEntry {
  const oldCredits = state.player.credits;
  state.player.credits += amount;

  // Prevent negative credits
  if (state.player.credits < 0) {
    state.player.credits = 0;
  }

  return {
    time: state.time,
    type: 'finance',
    message: amount >= 0
      ? `Gained ${amount} CGC`
      : `Lost ${Math.abs(amount)} CGC`,
    details: { oldCredits, newCredits: state.player.credits, change: amount },
  };
}

function applyHullDamage(state: GameState, amount: number): LogEntry | null {
  if (!state.playerShip) return null;

  const oldHull = state.playerShip.hull;
  state.playerShip.hull -= amount;

  // Prevent negative hull
  if (state.playerShip.hull < 0) {
    state.playerShip.hull = 0;
  }

  return {
    time: state.time,
    type: 'event',
    message: `Hull damaged: -${amount} HP`,
    details: { oldHull, newHull: state.playerShip.hull, damage: amount },
  };
}

function applyCargoDamage(state: GameState, percentLoss: number): LogEntry | null {
  if (!state.playerShip) return null;

  const lostItems: Record<string, number> = {};
  const fraction = percentLoss / 100;

  // Iterate over cargo items array
  for (const item of state.playerShip.cargo.items) {
    const loss = Math.ceil(item.quantity * fraction);
    if (loss > 0) {
      lostItems[item.commodityId] = loss;
      item.quantity -= loss;
      state.playerShip.cargo.used -= loss;
    }
  }

  // Remove items with 0 quantity
  state.playerShip.cargo.items = state.playerShip.cargo.items.filter(
    (item) => item.quantity > 0
  );

  return {
    time: state.time,
    type: 'event',
    message: `Lost ${percentLoss}% of cargo`,
    details: { lostItems, percentLoss },
  };
}

function applyReputationChange(
  state: GameState,
  factionId: string,
  amount: number
): LogEntry | null {
  // Find or create reputation entry
  let rep = state.player.reputation.find((r) => r.factionId === factionId);

  if (!rep) {
    rep = { factionId, reputation: 0, lastInteraction: state.time };
    state.player.reputation.push(rep);
  }

  const oldRep = rep.reputation;
  rep.reputation += amount;
  rep.lastInteraction = state.time;

  // Clamp reputation to [-100, 100]
  if (rep.reputation > 100) rep.reputation = 100;
  if (rep.reputation < -100) rep.reputation = -100;

  const faction = state.factions[factionId];
  const factionName = faction?.name || factionId;

  return {
    time: state.time,
    type: 'event',
    message: amount >= 0
      ? `Reputation with ${factionName} increased by ${amount}`
      : `Reputation with ${factionName} decreased by ${Math.abs(amount)}`,
    details: { factionId, oldRep, newRep: rep.reputation, change: amount },
  };
}

// ============================================================================
// EVENT LIFECYCLE
// ============================================================================

/**
 * Process active events - check for expiration
 */
export function processActiveEvents(state: GameState): void {
  const expiredEvents: GameEvent[] = [];

  // Find expired events
  for (let i = state.activeEvents.length - 1; i >= 0; i--) {
    const event = state.activeEvents[i];
    if (event.expiresAt && state.time >= event.expiresAt) {
      expiredEvents.push(event);
      state.activeEvents.splice(i, 1);
    }
  }

  // Move expired events to history with default resolution
  for (const event of expiredEvents) {
    state.eventHistory.push({
      ...event,
      resolvedAt: state.time,
      // If event expired without choice, apply first (default) choice if available
      chosenOptionId: event.choices?.[0]?.id,
    });

    // Apply default effects if event expired
    if (event.choices && event.choices.length > 0) {
      const defaultChoice = event.choices[0];
      applyAllEffects(state, defaultChoice.effects);
    }

    // Log expiration
    state.log.push({
      time: state.time,
      type: 'event',
      message: `Event "${event.title}" expired`,
    });
  }
}

/**
 * Check if any blocking events are active
 */
export function hasBlockingEvents(state: GameState): boolean {
  // Events with choices block travel/trade until resolved
  return state.activeEvents.some((e) => e.choices && e.choices.length > 0);
}

/**
 * Get blocking event (if any)
 */
export function getBlockingEvent(state: GameState): GameEvent | null {
  return state.activeEvents.find((e) => e.choices && e.choices.length > 0) || null;
}
