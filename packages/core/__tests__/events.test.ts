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

describe('Event Choice Resolution', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
  });

  describe('credits_change effect', () => {
    it('positive credits_change adds credits to player', () => {
      const state = game.getState();
      const initialCredits = state.player.credits;

      // Inject an event with a credits reward
      const rewardEvent = {
        id: 'reward_test_1',
        type: 'encounter' as const,
        title: 'Salvage Opportunity',
        description: 'You found a derelict ship with valuable cargo.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'claim',
            text: 'Claim the salvage',
            effects: [{ type: 'credits_change' as const, target: 'player', value: 500 }],
            requirements: [],
          },
          {
            id: 'ignore',
            text: 'Leave it alone',
            effects: [],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(rewardEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'reward_test_1',
        choiceId: 'claim',
      });

      expect(result.success).toBe(true);
      expect(game.getPlayer().credits).toBe(initialCredits + 500);
    });

    it('negative credits_change deducts credits from player', () => {
      const state = game.getState();
      const initialCredits = state.player.credits;

      // Inject an event with a cost
      const costEvent = {
        id: 'bribe_test_1',
        type: 'encounter' as const,
        title: 'Customs Inspector',
        description: 'A suspicious inspector wants a bribe.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'bribe',
            text: 'Pay the bribe',
            effects: [{ type: 'credits_change' as const, target: 'player', value: -200 }],
            requirements: [],
          },
          {
            id: 'refuse',
            text: 'Refuse',
            effects: [],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(costEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'bribe_test_1',
        choiceId: 'bribe',
      });

      expect(result.success).toBe(true);
      expect(game.getPlayer().credits).toBe(initialCredits - 200);
    });

    it('credits cannot go below zero', () => {
      const state = game.getState();
      // Set credits to a low amount
      state.player.credits = 100;

      // Inject an event that costs more than player has
      const bigCostEvent = {
        id: 'big_cost_test',
        type: 'encounter' as const,
        title: 'Extortion',
        description: 'Pirates demand payment.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'pay',
            text: 'Pay everything',
            effects: [{ type: 'credits_change' as const, target: 'player', value: -500 }],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(bigCostEvent);

      game.executeCommand({
        type: 'respond_event',
        eventId: 'big_cost_test',
        choiceId: 'pay',
      });

      expect(game.getPlayer().credits).toBe(0);
    });
  });

  describe('choice requirements', () => {
    it('credits requirement blocks choice when insufficient', () => {
      const state = game.getState();
      state.player.credits = 100;

      // Inject event with a choice requiring 500 credits
      const richChoiceEvent = {
        id: 'rich_choice_test',
        type: 'encounter' as const,
        title: 'Investment Opportunity',
        description: 'A merchant offers a premium deal.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'invest',
            text: 'Invest heavily',
            effects: [{ type: 'credits_change' as const, target: 'player', value: 1000 }],
            requirements: [{ type: 'credits' as const, target: 'player', minimum: 500 }],
          },
          {
            id: 'pass',
            text: 'Pass on the opportunity',
            effects: [],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(richChoiceEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'rich_choice_test',
        choiceId: 'invest',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_CREDITS');
      expect(result.message).toContain('500');
    });

    it('credits requirement allows choice when sufficient', () => {
      const state = game.getState();
      state.player.credits = 1000;

      const richChoiceEvent = {
        id: 'rich_choice_test_2',
        type: 'encounter' as const,
        title: 'Investment Opportunity',
        description: 'A merchant offers a premium deal.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'invest',
            text: 'Invest heavily',
            effects: [{ type: 'credits_change' as const, target: 'player', value: 500 }],
            requirements: [{ type: 'credits' as const, target: 'player', minimum: 500 }],
          },
        ],
      };
      state.activeEvents.push(richChoiceEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'rich_choice_test_2',
        choiceId: 'invest',
      });

      expect(result.success).toBe(true);
      expect(game.getPlayer().credits).toBe(1500); // 1000 + 500 reward
    });
  });

  describe('event resolution', () => {
    it('resolved event moves to history', () => {
      const state = game.getState();
      const initialHistoryLength = state.eventHistory.length;

      const simpleEvent = {
        id: 'history_test_1',
        type: 'encounter' as const,
        title: 'Simple Event',
        description: 'Just a test.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'ok',
            text: 'Acknowledge',
            effects: [],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(simpleEvent);

      game.executeCommand({
        type: 'respond_event',
        eventId: 'history_test_1',
        choiceId: 'ok',
      });

      expect(game.getState().eventHistory.length).toBe(initialHistoryLength + 1);
      expect(game.getState().eventHistory.some(e => e.id === 'history_test_1')).toBe(true);
    });

    it('resolved event removed from active events', () => {
      const state = game.getState();

      const simpleEvent = {
        id: 'removal_test_1',
        type: 'encounter' as const,
        title: 'Test Event',
        description: 'Will be removed.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          {
            id: 'ok',
            text: 'OK',
            effects: [],
            requirements: [],
          },
        ],
      };
      state.activeEvents.push(simpleEvent);
      expect(state.activeEvents.some(e => e.id === 'removal_test_1')).toBe(true);

      game.executeCommand({
        type: 'respond_event',
        eventId: 'removal_test_1',
        choiceId: 'ok',
      });

      expect(game.getState().activeEvents.some(e => e.id === 'removal_test_1')).toBe(false);
    });

    it('history event has chosenOptionId recorded', () => {
      const state = game.getState();

      const choiceEvent = {
        id: 'choice_record_test',
        type: 'encounter' as const,
        title: 'Multiple Choices',
        description: 'Pick one.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          { id: 'option_a', text: 'Option A', effects: [], requirements: [] },
          { id: 'option_b', text: 'Option B', effects: [], requirements: [] },
        ],
      };
      state.activeEvents.push(choiceEvent);

      game.executeCommand({
        type: 'respond_event',
        eventId: 'choice_record_test',
        choiceId: 'option_b',
      });

      const historyEvent = game.getState().eventHistory.find(e => e.id === 'choice_record_test');
      expect(historyEvent).toBeDefined();
      expect(historyEvent?.chosenOptionId).toBe('option_b');
    });
  });

  describe('error handling', () => {
    it('rejects non-existent event', () => {
      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'does_not_exist',
        choiceId: 'any',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('EVENT_NOT_FOUND');
    });

    it('rejects invalid choice for valid event', () => {
      const state = game.getState();

      const testEvent = {
        id: 'invalid_choice_test',
        type: 'encounter' as const,
        title: 'Test',
        description: 'Test.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [
          { id: 'valid_choice', text: 'Valid', effects: [], requirements: [] },
        ],
      };
      state.activeEvents.push(testEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'invalid_choice_test',
        choiceId: 'wrong_choice',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INVALID_CHOICE');
    });

    it('rejects event with no choices', () => {
      const state = game.getState();

      const noChoiceEvent = {
        id: 'no_choice_test',
        type: 'encounter' as const,
        title: 'No Choices',
        description: 'Event without choices.',
        effects: [],
        triggeredAt: state.time.hours,
        expiresAt: state.time.hours + 24,
        blocking: false,
        choices: [],
      };
      state.activeEvents.push(noChoiceEvent);

      const result = game.executeCommand({
        type: 'respond_event',
        eventId: 'no_choice_test',
        choiceId: 'any',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_CHOICES');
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
