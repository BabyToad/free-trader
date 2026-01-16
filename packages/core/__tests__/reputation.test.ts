/**
 * Unit tests for Faction Reputation system
 *
 * Tests: reputation effects on prices, access restrictions, spillover
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';

describe('Faction Reputation', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345); // Fixed seed for determinism
    // Buy a ship and hire crew to enable trading and travel
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
  });

  describe('trade price modifiers', () => {
    it('positive reputation reduces buy prices', () => {
      // Port Nusantara is controlled by golden_triangle_company
      const state = game.getState();
      const locationId = 'port_nusantara';
      const commodityId = 'grain';

      // Get base price
      const basePrice = state.markets.prices[locationId][commodityId];

      // Set player reputation with golden_triangle_company to +75 (allied)
      // Modify existing entry (players start with default reputation)
      const rep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      if (rep) {
        rep.reputation = 75;
      }

      // Buy grain - price should be discounted
      // At +75 reputation, expect 25% discount (0.75 modifier)
      const result = game.executeCommand({ type: 'buy', commodity: commodityId, quantity: 1 });

      expect(result.success).toBe(true);
      const log = result.logs?.[0];
      expect(log).toBeDefined();

      // Extract actual price from log details
      const actualPrice = log?.details?.price;
      const expectedDiscountedPrice = Math.round(basePrice * 0.75);

      expect(actualPrice).toBe(expectedDiscountedPrice);
    });

    it('negative reputation increases buy prices', () => {
      const state = game.getState();
      const locationId = 'port_nusantara';
      const commodityId = 'grain';

      const basePrice = state.markets.prices[locationId][commodityId];

      // Set reputation to -50 (unfriendly)
      const rep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      if (rep) {
        rep.reputation = -50;
      }

      const result = game.executeCommand({ type: 'buy', commodity: commodityId, quantity: 1 });

      expect(result.success).toBe(true);
      const log = result.logs?.[0];
      const actualPrice = log?.details?.price;

      // At -50 reputation (unfriendly), expect 25% markup (1.25 modifier)
      const expectedMarkupPrice = Math.round(basePrice * 1.25);

      expect(actualPrice).toBe(expectedMarkupPrice);
    });

    it('friendly reputation provides moderate discount', () => {
      const state = game.getState();
      const locationId = 'port_nusantara';
      const commodityId = 'grain';

      const basePrice = state.markets.prices[locationId][commodityId];

      // Set reputation to +50 (friendly but not allied)
      const rep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      if (rep) {
        rep.reputation = 50;
      }

      const result = game.executeCommand({ type: 'buy', commodity: commodityId, quantity: 1 });

      expect(result.success).toBe(true);
      const log = result.logs?.[0];
      const actualPrice = log?.details?.price;

      // At +50 reputation (friendly), expect 10% discount (0.90 modifier)
      const expectedPrice = Math.round(basePrice * 0.90);

      expect(actualPrice).toBe(expectedPrice);
    });

    it('neutral reputation applies no modifier', () => {
      const state = game.getState();
      const locationId = 'port_nusantara';
      const commodityId = 'grain';

      const basePrice = state.markets.prices[locationId][commodityId];

      // No reputation entry (neutral = 0)
      // Don't push any reputation

      const result = game.executeCommand({ type: 'buy', commodity: commodityId, quantity: 1 });

      expect(result.success).toBe(true);
      const log = result.logs?.[0];
      const actualPrice = log?.details?.price;

      // At neutral reputation, price should be base price (no modifier)
      expect(actualPrice).toBe(basePrice);
    });

    it('reputation affects sell prices too', () => {
      const state = game.getState();
      const locationId = 'port_nusantara';
      const commodityId = 'grain';

      // First buy some grain at neutral rep
      const buyResult = game.executeCommand({ type: 'buy', commodity: commodityId, quantity: 5 });
      expect(buyResult.success).toBe(true);

      const basePrice = state.markets.prices[locationId][commodityId];

      // Now set allied reputation
      const rep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      if (rep) {
        rep.reputation = 80;
      }

      // Sell - allied status should give better sell prices
      const sellResult = game.executeCommand({ type: 'sell', commodity: commodityId, quantity: 1 });

      expect(sellResult.success).toBe(true);
      const log = sellResult.logs?.[0];
      const actualPrice = log?.details?.price;

      // Allied status should provide a sell bonus (prices are higher when selling)
      // At +80 reputation, sell price should be 25% higher
      const expectedPrice = Math.round(basePrice * 1.25);

      expect(actualPrice).toBe(expectedPrice);
    });
  });

  describe('access restrictions', () => {
    it('hostile reputation blocks docking at faction locations', () => {
      const state = game.getState();

      // Set hostile reputation with highbeam_multistellar (controls Lazuna)
      const hmRep = state.player.reputation.find(r => r.factionId === 'highbeam_multistellar');
      if (hmRep) {
        hmRep.reputation = -80; // Hostile
      } else {
        state.player.reputation.push({
          factionId: 'highbeam_multistellar',
          reputation: -80,
          lastInteraction: state.time,
        });
      }

      // Refuel first (must be docked), then undock
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });

      // Travel to Lazuna (highbeam_multistellar controlled, 2 fuel needed)
      const travelResult = game.executeCommand({ type: 'travel', destination: 'lazuna' });

      // Travel should succeed
      expect(travelResult.success).toBe(true);

      // Wait for arrival (route is 48 hours, wait extra to be safe)
      game.executeCommand({ type: 'wait', hours: 60 });

      // Attempt to dock should fail
      const dockResult = game.executeCommand({ type: 'dock' });

      expect(dockResult.success).toBe(false);
      expect(dockResult.error).toBe('ACCESS_DENIED');
      expect(dockResult.message).toContain('hostile');
    });

    it('friendly reputation allows docking', () => {
      const state = game.getState();

      // Set friendly reputation with highbeam_multistellar
      const hmRep = state.player.reputation.find(r => r.factionId === 'highbeam_multistellar');
      if (hmRep) {
        hmRep.reputation = 50; // Friendly
      }

      // Refuel first (must be docked), then undock
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'lazuna' });
      game.executeCommand({ type: 'wait', hours: 60 });

      const dockResult = game.executeCommand({ type: 'dock' });

      expect(dockResult.success).toBe(true);
    });

    it('locations without dominant faction allow anyone to dock', () => {
      const state = game.getState();

      // Timara has no dominant faction
      // Refuel first (must be docked), then undock
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'timara' });
      game.executeCommand({ type: 'wait', hours: 50 });

      const dockResult = game.executeCommand({ type: 'dock' });

      expect(dockResult.success).toBe(true);
    });
  });

  describe('reputation spillover', () => {
    it('gaining reputation with a faction also affects allied factions', () => {
      const state = game.getState();

      // Set up faction relationships (maelstrom_corsairs allied with cobalt_syndicate)
      state.factions['maelstrom_corsairs'].relationships['cobalt_syndicate'] = 80;
      state.factions['cobalt_syndicate'].relationships['maelstrom_corsairs'] = 80;

      // Reset existing reputation entries to 0 for this test
      const corsairRep = state.player.reputation.find(r => r.factionId === 'maelstrom_corsairs');
      if (corsairRep) corsairRep.reputation = 0;

      const syndicateRep = state.player.reputation.find(r => r.factionId === 'cobalt_syndicate');
      if (syndicateRep) syndicateRep.reputation = 0;

      // Simulate a +20 reputation gain with corsairs
      // This should spill over to cobalt_syndicate
      if (corsairRep) corsairRep.reputation = 20;

      // Trigger reputation spillover (normally done by game on rep change)
      game.applyReputationSpillover('maelstrom_corsairs', 20);

      // Check cobalt_syndicate reputation
      const finalSyndicateRep = state.player.reputation.find(r => r.factionId === 'cobalt_syndicate');

      // Spillover: 20 * (80/100) * 0.25 = 4
      expect(finalSyndicateRep).toBeDefined();
      expect(finalSyndicateRep!.reputation).toBe(4);
    });

    it('gaining reputation with a faction decreases rep with enemy factions', () => {
      const state = game.getState();

      // Set up hostile relationship (fifth_legion hates maelstrom_corsairs)
      state.factions['fifth_legion'].relationships['maelstrom_corsairs'] = -80;
      state.factions['maelstrom_corsairs'].relationships['fifth_legion'] = -80;

      // Reset existing reputation entries to 0 for this test
      const corsairRep = state.player.reputation.find(r => r.factionId === 'maelstrom_corsairs');
      if (corsairRep) corsairRep.reputation = 0;

      const legionRep = state.player.reputation.find(r => r.factionId === 'fifth_legion');
      if (legionRep) legionRep.reputation = 0;

      // Gain +20 with corsairs
      if (corsairRep) corsairRep.reputation = 20;

      game.applyReputationSpillover('maelstrom_corsairs', 20);

      // Check fifth_legion reputation
      const finalLegionRep = state.player.reputation.find(r => r.factionId === 'fifth_legion');

      // Spillover: 20 * (-80/100) * 0.25 = -4
      expect(finalLegionRep).toBeDefined();
      expect(finalLegionRep!.reputation).toBe(-4);
    });
  });

  describe('trading affects reputation', () => {
    it('buying from faction-controlled location increases reputation', () => {
      const state = game.getState();

      // Player starts with neutral (0) reputation with golden_triangle_company
      const initialRep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      expect(initialRep).toBeDefined();
      const initialRepValue = initialRep!.reputation;
      expect(initialRepValue).toBe(0); // Start at neutral

      // After buying shuttle (5000 CGC), player has 5000 CGC remaining
      // Buy 4 precious_minerals (500 CGC base, 1 volume each) = ~2000 CGC total
      // This gives floor(2000/2000) = 1 rep gain
      // Port Nusantara is controlled by golden_triangle_company
      const result = game.executeCommand({ type: 'buy', commodity: 'precious_minerals', quantity: 4 });
      expect(result.success).toBe(true);

      // Check reputation increased (+1 rep per 2000 CGC spent)
      const newRep = state.player.reputation.find(r => r.factionId === 'golden_triangle_company');
      expect(newRep).toBeDefined();
      expect(newRep!.reputation).toBeGreaterThan(initialRepValue);
    });
  });
});
