/**
 * Event Triggers
 *
 * Defines when and how events can fire. Each trigger specifies:
 * - Type: When the trigger is checked (travel, dock, time, state)
 * - Condition: Game state requirements for firing
 * - Probability: Chance to fire per check
 * - Generator: Factory function to create the event
 */

import type { GameEvent, GameState, GameTime } from '../types.js';
import { SeededRandom } from '../utils/random.js';

// ============================================================================
// TRIGGER INTERFACE
// ============================================================================

export type TriggerType = 'travel' | 'dock' | 'time' | 'state';

export interface EventTrigger {
  /** Unique identifier */
  id: string;

  /** When this trigger is checked */
  type: TriggerType;

  /** Condition function - return true if trigger can fire */
  condition: (state: GameState) => boolean;

  /** Probability of firing (0-1), checked when condition is met */
  probability: number;

  /** Minimum hours between firings (prevents spam) */
  cooldown?: number;

  /** Last time this trigger fired */
  lastFired?: GameTime;

  /** Factory function to create the event */
  generator: (state: GameState, rng: SeededRandom) => GameEvent;
}

// ============================================================================
// TRIGGER REGISTRY
// ============================================================================

/** Global registry of all event triggers */
const triggerRegistry: EventTrigger[] = [];

/**
 * Register a new event trigger
 */
export function registerTrigger(trigger: EventTrigger): void {
  // Check for duplicate ID
  const existing = triggerRegistry.findIndex((t) => t.id === trigger.id);
  if (existing !== -1) {
    triggerRegistry[existing] = trigger;
  } else {
    triggerRegistry.push(trigger);
  }
}

/**
 * Get all registered triggers of a specific type
 */
export function getTriggersByType(type: TriggerType): EventTrigger[] {
  return triggerRegistry.filter((t) => t.type === type);
}

/**
 * Get all registered triggers
 */
export function getAllTriggers(): EventTrigger[] {
  return [...triggerRegistry];
}

/**
 * Clear all triggers (for testing)
 */
export function clearTriggers(): void {
  triggerRegistry.length = 0;
}

/**
 * Reset all trigger cooldowns (for testing)
 */
export function resetTriggerCooldowns(): void {
  for (const trigger of triggerRegistry) {
    trigger.lastFired = undefined;
  }
}

// ============================================================================
// TRIGGER CHECKING
// ============================================================================

/**
 * Check triggers of a specific type and return any fired events
 */
export function checkTriggers(
  type: TriggerType,
  state: GameState,
  rng: SeededRandom
): GameEvent[] {
  const events: GameEvent[] = [];
  const triggers = getTriggersByType(type);

  for (const trigger of triggers) {
    // Skip if on cooldown
    if (trigger.cooldown && trigger.lastFired !== undefined) {
      if (state.time - trigger.lastFired < trigger.cooldown) {
        continue;
      }
    }

    // Check condition
    if (!trigger.condition(state)) {
      continue;
    }

    // Roll probability
    if (rng.next() < trigger.probability) {
      const event = trigger.generator(state, rng);
      events.push(event);
      trigger.lastFired = state.time;
    }
  }

  return events;
}
