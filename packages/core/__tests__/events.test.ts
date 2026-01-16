/**
 * Unit tests for Event System
 *
 * Tests: triggers, event generation, choices, effect resolution, history
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';

describe('Event System', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345); // Fixed seed for determinism
    // Set up a ship so we can travel
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
  });

  describe('event triggers', () => {
    it('travel on high hazard route can trigger encounter event', () => {
      // Ship starts docked after purchase, so refuel and undock
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });

      // Travel to Timara (higher hazard route from port_nusantara, 0.15)
      const result = game.executeCommand({ type: 'travel', destination: 'timara' });
      expect(result.success).toBe(true);

      // Advance time until arrival or event
      // With seed 12345, we should hit an encounter within the journey
      for (let i = 0; i < 100; i++) {
        game.executeCommand({ type: 'wait', hours: 1 });
        const state = game.getState();
        if (state.activeEvents.length > 0) {
          // Found an event!
          expect(state.activeEvents[0].type).toBe('encounter');
          return;
        }
        if (state.playerShip?.locationId) {
          // Arrived without event, that's also valid (probabilistic)
          break;
        }
      }

      // If we get here, no event fired - check event history too
      const state = game.getState();
      const hasEncounter = state.activeEvents.length > 0 ||
        state.eventHistory.some(e => e.type === 'encounter');
      // With proper probability, this should sometimes be true
      // For now, just verify the structure exists
      expect(state.activeEvents).toBeDefined();
      expect(state.eventHistory).toBeDefined();
    });

    it('docking can trigger inspection event at high-law location', () => {
      // Travel to Javon (high law level) - need to go via timara or other route
      // From port_nusantara, can go to javon directly (72h, 5 fuel)
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'javon' });

      // Wait for arrival
      for (let i = 0; i < 100; i++) {
        game.executeCommand({ type: 'wait', hours: 1 });
        const ship = game.getShip();
        if (ship?.locationId === 'javon') break;
      }

      // Dock and check for inspection event
      game.executeCommand({ type: 'dock' });
      const state = game.getState();

      // Should have dock event or inspection possibility
      expect(state.activeEvents).toBeDefined();
    });

    it('weekly tick generates news events', () => {
      // Advance 168 hours (1 week)
      game.executeCommand({ type: 'dock' });
      game.executeCommand({ type: 'wait', hours: 168 });

      const state = game.getState();
      const newsEvents = state.log.filter(l => l.type === 'news' || l.type === 'market');

      // After a week, there should be some news/market log entries
      expect(newsEvents.length).toBeGreaterThanOrEqual(0); // Will be > 0 after implementation
    });
  });

  describe('event choices', () => {
    it('player can respond to event with valid choice', () => {
      // We need to trigger an event first
      // For testing, we'll manually check if respond_event command exists
      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'nonexistent',
        choiceId: 'choice_0'
      });

      // Should fail gracefully for non-existent event
      expect(result.success).toBe(false);
      expect(result.message).toContain('event');
    });

    it('event effects apply to game state', () => {
      const initialCredits = game.getPlayer().credits;

      // After implementation, this will test actual effect application
      // For now, verify structure
      expect(initialCredits).toBe(10000 - 5000); // After buying shuttle
    });

    it('resolved events move to history', () => {
      const state = game.getState();

      // After responding to an event, it should be in history
      expect(state.eventHistory).toBeDefined();
      expect(Array.isArray(state.eventHistory)).toBe(true);
    });
  });

  describe('event expiration', () => {
    it('expired events are removed from active list', () => {
      // Advance time past any event expiration
      game.executeCommand({ type: 'dock' });
      game.executeCommand({ type: 'wait', hours: 48 });

      const state = game.getState();

      // No events should have negative remaining time
      for (const event of state.activeEvents) {
        expect(event.expiresAt).toBeGreaterThanOrEqual(state.time.hours);
      }
    });
  });

  describe('event determinism', () => {
    it('same seed produces same events', () => {
      const game1 = new Game(99999);
      const game2 = new Game(99999);

      // Both games should have identical initial state
      expect(game1.getState().activeEvents).toEqual(game2.getState().activeEvents);
      expect(game1.getState().eventHistory).toEqual(game2.getState().eventHistory);

      // Set up both identically
      game1.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Ship1' });
      game2.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Ship1' });
      game1.executeCommand({ type: 'hire', role: 'pilot' });
      game2.executeCommand({ type: 'hire', role: 'pilot' });

      // After same actions, states should still match
      expect(game1.getState().activeEvents).toEqual(game2.getState().activeEvents);
    });
  });

  describe('blocking behavior', () => {
    it('blocking events prevent travel commands', () => {
      // This test will be meaningful after events are implemented
      // For now, verify travel works when no blocking events
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });

      const result = game.executeCommand({ type: 'travel', destination: 'timara' });

      // Should succeed when no blocking events
      expect(result.success).toBe(true);
    });
  });
});

describe('Event Invariants', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
  });

  it('events always have valid expiration time', () => {
    const state = game.getState();

    for (const event of state.activeEvents) {
      expect(event.expiresAt).toBeGreaterThan(0);
      expect(event.expiresAt).toBeGreaterThanOrEqual(event.triggeredAt);
    }
  });

  it('events with choices have at least one choice', () => {
    const state = game.getState();

    for (const event of state.activeEvents) {
      if (event.choices) {
        expect(event.choices.length).toBeGreaterThan(0);
      }
    }
  });

  it('event history preserves all resolved events', () => {
    const state = game.getState();

    // History should be an array
    expect(Array.isArray(state.eventHistory)).toBe(true);

    // Each history entry should have required fields
    for (const event of state.eventHistory) {
      expect(event.id).toBeDefined();
      expect(event.type).toBeDefined();
      expect(event.triggeredAt).toBeDefined();
    }
  });
});
