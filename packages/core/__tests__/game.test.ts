/**
 * Unit tests for Game class
 *
 * Tests: initialization, commands, invariants, trading, navigation, crew, time
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';
import { STARTING_CREDITS } from '../src/data/loader.js';

describe('Game', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345); // Fixed seed for determinism
  });

  describe('initialization', () => {
    it('creates game with starting credits', () => {
      const player = game.getPlayer();
      expect(player.credits).toBe(STARTING_CREDITS);
    });

    it('starts with no ship', () => {
      expect(game.getShip()).toBeNull();
    });

    it('starts at time 0', () => {
      expect(game.getTime()).toBe(0);
    });

    it('creates markets for all locations', () => {
      const state = game.getState();
      const locationIds = Object.keys(state.locations);
      const marketLocationIds = Object.keys(state.markets.prices);

      expect(marketLocationIds).toEqual(expect.arrayContaining(locationIds));
    });

    it('is deterministic with same seed', () => {
      const game1 = new Game(42);
      const game2 = new Game(42);

      expect(game1.getState().markets.prices).toEqual(game2.getState().markets.prices);
    });

    it('creates initial log entry', () => {
      const log = game.getLog(1);
      expect(log.length).toBe(1);
      expect(log[0].type).toBe('system');
      expect(log[0].message).toContain('Welcome');
    });
  });

  describe('buy_ship command', () => {
    it('allows purchasing a shuttle with starting credits', () => {
      const result = game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });

      expect(result.success).toBe(true);
      expect(game.getShip()).not.toBeNull();
      expect(game.getShip()!.name).toBe('Test Ship');
    });

    it('deducts ship cost from credits', () => {
      const creditsBefore = game.getPlayer().credits;
      const shipClass = game.getState().shipClasses['shuttle'];

      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      expect(game.getPlayer().credits).toBe(creditsBefore - shipClass.basePrice);
    });

    it('fails with insufficient funds', () => {
      const result = game.executeCommand({ type: 'buy_ship', classId: 'free_merchant', name: 'Big Ship' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_FUNDS');
    });

    it('fails with unknown ship class', () => {
      const result = game.executeCommand({ type: 'buy_ship', classId: 'nonexistent', name: 'Test' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('UNKNOWN_CLASS');
    });

    it('ship starts docked at Port Nusantara', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      const ship = game.getShip()!;
      expect(ship.docked).toBe(true);
      expect(ship.locationId).toBe('port_nusantara');
    });

    it('ship starts with full fuel', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      const ship = game.getShip()!;
      const shipClass = game.getState().shipClasses['shuttle'];
      expect(ship.fuel).toBe(shipClass.fuelCapacity);
    });

    it('updates player stats', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      expect(game.getPlayer().stats.shipsBought).toBe(1);
    });
  });

  describe('hire command', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
    });

    it('hires crew member', () => {
      const result = game.executeCommand({ type: 'hire', role: 'pilot', name: 'Test Pilot' });

      expect(result.success).toBe(true);
      expect(game.getPlayer().crew.length).toBe(1);
      expect(game.getPlayer().crew[0].role).toBe('pilot');
    });

    it('fails when not docked', () => {
      game.executeCommand({ type: 'undock' });

      const result = game.executeCommand({ type: 'hire', role: 'pilot' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_DOCKED');
    });

    it('fails without ship', () => {
      const newGame = new Game(12345);

      const result = newGame.executeCommand({ type: 'hire', role: 'pilot' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIP');
    });

    it('updates player stats', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });

      expect(game.getPlayer().stats.crewHired).toBe(1);
    });
  });

  describe('fire command', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot', name: 'Test Pilot' });
    });

    it('fires crew member', () => {
      const crewId = game.getPlayer().crew[0].id;

      const result = game.executeCommand({ type: 'fire', crewId });

      expect(result.success).toBe(true);
      expect(game.getPlayer().crew.length).toBe(0);
    });

    it('fails with invalid crew id', () => {
      const result = game.executeCommand({ type: 'fire', crewId: 'nonexistent' });

      expect(result.success).toBe(false);
      expect(result.error).toBe('CREW_NOT_FOUND');
    });

    it('updates player stats', () => {
      const crewId = game.getPlayer().crew[0].id;

      game.executeCommand({ type: 'fire', crewId });

      expect(game.getPlayer().stats.crewFired).toBe(1);
    });
  });

  describe('trading commands', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot' });
    });

    describe('buy', () => {
      it('buys commodity when docked', () => {
        const creditsBefore = game.getPlayer().credits;
        const result = game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });

        expect(result.success).toBe(true);
        expect(game.getPlayer().credits).toBeLessThan(creditsBefore);
        expect(game.getShip()!.cargo.items.some((i) => i.commodityId === 'grain')).toBe(true);
      });

      it('fails when not docked', () => {
        game.executeCommand({ type: 'undock' });

        const result = game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('NOT_DOCKED');
      });

      it('fails with insufficient funds', () => {
        // Try to buy more than we can afford
        const result = game.executeCommand({ type: 'buy', commodity: 'luxuries', quantity: 1000 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('INSUFFICIENT_FUNDS');
      });

      it('fails with insufficient cargo space', () => {
        // Shuttle has 20 cargo, try to buy more
        const result = game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 100 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('INSUFFICIENT_SPACE');
      });

      it('fails with unknown commodity', () => {
        const result = game.executeCommand({ type: 'buy', commodity: 'nonexistent', quantity: 1 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('UNKNOWN_COMMODITY');
      });

      it('stacks with existing cargo', () => {
        game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 2 });
        game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 3 });

        const cargoItem = game.getShip()!.cargo.items.find((i) => i.commodityId === 'grain');
        expect(cargoItem!.quantity).toBe(5);
      });

      it('updates cargo used correctly', () => {
        const commodity = game.getState().commodities['grain'];
        game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });

        expect(game.getShip()!.cargo.used).toBe(5 * commodity.volumePerUnit);
      });
    });

    describe('sell', () => {
      beforeEach(() => {
        game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });
      });

      it('sells commodity when docked', () => {
        const creditsBefore = game.getPlayer().credits;
        const result = game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 3 });

        expect(result.success).toBe(true);
        expect(game.getPlayer().credits).toBeGreaterThan(creditsBefore);
      });

      it('reduces cargo quantity', () => {
        game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 3 });

        const cargoItem = game.getShip()!.cargo.items.find((i) => i.commodityId === 'grain');
        expect(cargoItem!.quantity).toBe(2);
      });

      it('removes cargo item when fully sold', () => {
        game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 5 });

        const cargoItem = game.getShip()!.cargo.items.find((i) => i.commodityId === 'grain');
        expect(cargoItem).toBeUndefined();
      });

      it('fails when not docked', () => {
        game.executeCommand({ type: 'undock' });

        const result = game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 3 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('NOT_DOCKED');
      });

      it('fails with insufficient cargo', () => {
        const result = game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 100 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('INSUFFICIENT_CARGO');
      });

      it('updates trade stats', () => {
        game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 5 });

        expect(game.getPlayer().stats.tradesCompleted).toBe(1);
      });

      it('updates cargo used correctly', () => {
        const usedBefore = game.getShip()!.cargo.used;
        const commodity = game.getState().commodities['grain'];

        game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 3 });

        expect(game.getShip()!.cargo.used).toBe(usedBefore - 3 * commodity.volumePerUnit);
      });
    });
  });

  describe('navigation commands', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot' });
    });

    describe('undock', () => {
      it('undocks when docked', () => {
        const result = game.executeCommand({ type: 'undock' });

        expect(result.success).toBe(true);
        expect(game.getShip()!.docked).toBe(false);
      });

      it('fails when not docked', () => {
        game.executeCommand({ type: 'undock' });

        const result = game.executeCommand({ type: 'undock' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('NOT_DOCKED');
      });
    });

    describe('dock', () => {
      it('docks when at location', () => {
        game.executeCommand({ type: 'undock' });

        const result = game.executeCommand({ type: 'dock' });

        expect(result.success).toBe(true);
        expect(game.getShip()!.docked).toBe(true);
      });

      it('fails when already docked', () => {
        const result = game.executeCommand({ type: 'dock' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('ALREADY_DOCKED');
      });
    });

    describe('travel', () => {
      beforeEach(() => {
        game.executeCommand({ type: 'undock' });
      });

      it('initiates travel to valid destination', () => {
        const result = game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(result.success).toBe(true);
        expect(game.getShip()!.travelRoute).toBeDefined();
        expect(game.getShip()!.travelRoute!.to).toBe('javon');
      });

      it('consumes fuel', () => {
        const fuelBefore = game.getShip()!.fuel;

        game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(game.getShip()!.fuel).toBeLessThan(fuelBefore);
      });

      it('clears location while traveling', () => {
        game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(game.getShip()!.locationId).toBeNull();
      });

      it('fails when docked', () => {
        game.executeCommand({ type: 'dock' });

        const result = game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('STILL_DOCKED');
      });

      it('fails when already traveling', () => {
        game.executeCommand({ type: 'travel', destination: 'javon' });

        const result = game.executeCommand({ type: 'travel', destination: 'serambi' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('IN_TRANSIT');
      });

      it('fails with insufficient fuel', () => {
        // Drain fuel
        const ship = game.getShip()!;
        ship.fuel = 0;

        const result = game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('INSUFFICIENT_FUEL');
      });

      it('fails without crew', () => {
        const crewId = game.getPlayer().crew[0].id;
        game.executeCommand({ type: 'fire', crewId });

        const result = game.executeCommand({ type: 'travel', destination: 'javon' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('INSUFFICIENT_CREW');
      });

      it('fails with unknown destination', () => {
        const result = game.executeCommand({ type: 'travel', destination: 'nonexistent' });

        expect(result.success).toBe(false);
        expect(result.error).toBe('UNKNOWN_DESTINATION');
      });
    });

    describe('refuel', () => {
      it('adds fuel when docked', () => {
        // Use some fuel first (shuttle has capacity 5)
        const ship = game.getShip()!;
        ship.fuel = 2; // Set below capacity

        const result = game.executeCommand({ type: 'refuel', amount: 10 });

        expect(result.success).toBe(true);
        expect(ship.fuel).toBe(5); // Capped at shuttle capacity
      });

      it('deducts credits', () => {
        const ship = game.getShip()!;
        ship.fuel = 0;
        const creditsBefore = game.getPlayer().credits;

        game.executeCommand({ type: 'refuel', amount: 10 });

        expect(game.getPlayer().credits).toBeLessThan(creditsBefore);
      });

      it('fails when not docked', () => {
        game.executeCommand({ type: 'undock' });

        const result = game.executeCommand({ type: 'refuel', amount: 10 });

        expect(result.success).toBe(false);
        expect(result.error).toBe('NOT_DOCKED');
      });

      it('caps at fuel capacity', () => {
        const shipClass = game.getState().shipClasses['shuttle'];

        game.executeCommand({ type: 'refuel', amount: 1000 });

        expect(game.getShip()!.fuel).toBe(shipClass.fuelCapacity);
      });
    });
  });

  describe('time advancement', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot' });
    });

    it('advances time with wait command', () => {
      const result = game.executeCommand({ type: 'wait', hours: 10 });

      expect(result.success).toBe(true);
      expect(game.getTime()).toBe(10);
    });

    it('rejects invalid wait times', () => {
      const result = game.executeCommand({ type: 'wait', hours: 1000 });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INVALID_HOURS');
    });

    it('completes travel after enough time', () => {
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'javon' });

      const arrivalTime = game.getShip()!.travelRoute!.arrivesAt;

      game.executeCommand({ type: 'wait', hours: arrivalTime + 1 });

      expect(game.getShip()!.travelRoute).toBeUndefined();
      expect(game.getShip()!.locationId).toBe('javon');
    });

    it('deducts daily expenses', () => {
      const creditsBefore = game.getPlayer().credits;

      game.executeCommand({ type: 'wait', hours: 24 });

      expect(game.getPlayer().credits).toBeLessThan(creditsBefore);
    });

    it('updates markets weekly', () => {
      const pricesBefore = JSON.parse(JSON.stringify(game.getState().markets.prices));

      game.executeCommand({ type: 'wait', hours: 168 }); // 1 week

      const pricesAfter = game.getState().markets.prices;
      expect(pricesAfter).not.toEqual(pricesBefore);
    });
  });

  describe('game invariants', () => {
    beforeEach(() => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot' });
    });

    it('credits never go below 0 (bankruptcy clamps to 0)', () => {
      // Drain credits via expenses
      game.executeCommand({ type: 'wait', hours: 24 * 365 }); // 1 year of expenses

      expect(game.getPlayer().credits).toBeGreaterThanOrEqual(0);
    });

    it('fuel never goes below 0', () => {
      const ship = game.getShip()!;
      expect(ship.fuel).toBeGreaterThanOrEqual(0);

      // Can't travel without fuel
      ship.fuel = 0;
      game.executeCommand({ type: 'undock' });
      const result = game.executeCommand({ type: 'travel', destination: 'javon' });

      expect(result.success).toBe(false);
      expect(ship.fuel).toBe(0);
    });

    it('cargo used never exceeds capacity', () => {
      const ship = game.getShip()!;

      // Try to buy too much
      game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 100 });

      expect(ship.cargo.used).toBeLessThanOrEqual(ship.cargo.capacity);
    });

    it('cargo used never goes below 0', () => {
      game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });
      game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 5 });

      expect(game.getShip()!.cargo.used).toBeGreaterThanOrEqual(0);
    });
  });

  describe('serialization', () => {
    it('serializes and deserializes to same state', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 5 });

      const json = game.serialize();
      const restored = Game.deserialize(json);

      expect(restored.getPlayer().credits).toBe(game.getPlayer().credits);
      expect(restored.getShip()!.name).toBe(game.getShip()!.name);
      expect(restored.getShip()!.cargo.items).toEqual(game.getShip()!.cargo.items);
      expect(restored.getTime()).toBe(game.getTime());
    });

    it('preserves RNG state through serialization', () => {
      const json = game.serialize();
      const restored = Game.deserialize(json);

      // Both should produce same sequence from this point
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test1' });
      restored.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test1' });

      // Market updates use RNG, should be deterministic
      game.advanceTime(168);
      restored.advanceTime(168);

      expect(game.getState().markets.prices).toEqual(restored.getState().markets.prices);
    });
  });

  describe('getters', () => {
    it('getFormattedTime returns readable format', () => {
      game.advanceTime(25);

      const formatted = game.getFormattedTime();

      expect(formatted).toContain('Day');
      expect(formatted).toContain(':');
    });

    it('getLog returns recent entries', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      const log = game.getLog(5);

      expect(log.length).toBeLessThanOrEqual(5);
      expect(log.some((e) => e.message.includes('Purchased'))).toBe(true);
    });

    it('getMarketPrices returns prices for current location', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      const prices = game.getMarketPrices();

      expect(prices).not.toBeNull();
      expect(prices!['grain']).toBeGreaterThan(0);
    });

    it('getAvailableRoutes returns routes from current location', () => {
      game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });

      const routes = game.getAvailableRoutes();

      expect(routes.length).toBeGreaterThan(0);
      expect(routes.every((r) => r.from === 'port_nusantara' || r.to === 'port_nusantara')).toBe(true);
    });
  });
});

describe('Game - simulation runs', () => {
  it('survives 100 days of gameplay', () => {
    const game = new Game(42);

    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Trader' });
    game.executeCommand({ type: 'hire', role: 'pilot' });

    // Simulate 100 days of waiting
    for (let day = 0; day < 100; day++) {
      game.executeCommand({ type: 'wait', hours: 24 });

      // Invariants
      expect(game.getPlayer().credits).toBeGreaterThanOrEqual(0);
      expect(game.getShip()!.fuel).toBeGreaterThanOrEqual(0);
      expect(game.getShip()!.cargo.used).toBeLessThanOrEqual(game.getShip()!.cargo.capacity);
    }
  });

  it('survives a trade loop', () => {
    const game = new Game(42);

    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Trader' });
    game.executeCommand({ type: 'hire', role: 'pilot' });

    // Buy cargo
    game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 10 });

    // Travel
    game.executeCommand({ type: 'undock' });
    game.executeCommand({ type: 'travel', destination: 'javon' });

    // Wait for arrival
    const arrivalTime = game.getShip()!.travelRoute!.arrivesAt;
    game.executeCommand({ type: 'wait', hours: arrivalTime + 1 });

    // Dock and sell
    game.executeCommand({ type: 'dock' });
    game.executeCommand({ type: 'sell', commodity: 'grain', quantity: 10 });

    // Verify state is valid
    expect(game.getPlayer().credits).toBeGreaterThanOrEqual(0);
    expect(game.getShip()!.locationId).toBe('javon');
    expect(game.getShip()!.cargo.used).toBe(0);
    expect(game.getPlayer().stats.tradesCompleted).toBe(1);
  });
});

// ============================================================================
// REPAIR COMMAND TESTS
// ============================================================================

describe('Repair Command', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
  });

  it('repairs damaged ship for credits', () => {
    const state = game.getState();
    const locationId = state.playerShip!.locationId!;
    // Ensure location has repairs
    state.locations[locationId].repairAvailable = true;

    // Shuttle has 10 hull points - set damage below max
    const shipClass = state.shipClasses[state.playerShip!.classId];
    const maxHull = shipClass.hullPoints; // Should be 10 for shuttle
    state.playerShip!.hull = 5; // Damage the ship to 5 (out of 10)

    const creditsBefore = state.player.credits;
    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(true);
    expect(game.getShip()!.hull).toBe(maxHull); // Fully repaired
    expect(game.getPlayer().credits).toBeLessThan(creditsBefore);
  });

  it('rejects repair when no ship', () => {
    const state = game.getState();
    state.playerShip = null;

    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('NO_SHIP');
  });

  it('rejects repair when not docked', () => {
    game.executeCommand({ type: 'refuel', amount: 5 });
    game.executeCommand({ type: 'undock' });

    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('NOT_DOCKED');
  });

  it('rejects repair at location without repair facilities', () => {
    const state = game.getState();
    const locationId = state.playerShip!.locationId!;
    state.locations[locationId].repairAvailable = false;

    // Shuttle has 10 hull points - set damage below max
    state.playerShip!.hull = 5;

    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('NO_REPAIRS_AVAILABLE');
  });

  it('rejects repair when ship is fully repaired', () => {
    const state = game.getState();
    const locationId = state.playerShip!.locationId!;
    // Ensure location has repairs
    state.locations[locationId].repairAvailable = true;

    // Ship is at full hull after purchase
    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('NO_DAMAGE');
  });

  it('rejects repair with insufficient funds', () => {
    const state = game.getState();
    const locationId = state.playerShip!.locationId!;
    // Ensure location has repairs
    state.locations[locationId].repairAvailable = true;

    // Damage the ship
    state.playerShip!.hull = 1;
    state.player.credits = 1; // No money

    const result = game.executeCommand({ type: 'repair' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('INSUFFICIENT_FUNDS');
  });
});

// ============================================================================
// SELL SHIP COMMAND TESTS
// ============================================================================

describe('Sell Ship Command', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test Ship' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
  });

  it('sells ship for 50% of base price', () => {
    const shipId = game.getShip()!.id;
    const creditsBefore = game.getPlayer().credits;

    // Shuttle base price is 5000, so sale price should be 2500
    const result = game.executeCommand({ type: 'sell_ship', shipId });

    expect(result.success).toBe(true);
    expect(game.getPlayer().credits).toBe(creditsBefore + 2500);
    expect(game.getShip()).toBeNull();
  });

  it('rejects selling non-active ship', () => {
    const result = game.executeCommand({ type: 'sell_ship', shipId: 'fake_ship_id' });

    expect(result.success).toBe(false);
    expect(result.error).toBe('INVALID_SHIP');
  });

  it('rejects selling when not docked', () => {
    const shipId = game.getShip()!.id;
    game.executeCommand({ type: 'refuel', amount: 5 });
    game.executeCommand({ type: 'undock' });

    const result = game.executeCommand({ type: 'sell_ship', shipId });

    expect(result.success).toBe(false);
    expect(result.error).toBe('NOT_DOCKED');
  });

  it('rejects selling when cargo not empty', () => {
    const shipId = game.getShip()!.id;
    game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 1 });

    const result = game.executeCommand({ type: 'sell_ship', shipId });

    expect(result.success).toBe(false);
    expect(result.error).toBe('CARGO_NOT_EMPTY');
  });

  it('increments shipsSold stat', () => {
    const shipId = game.getShip()!.id;
    const statsBefore = game.getPlayer().stats.shipsSold;

    game.executeCommand({ type: 'sell_ship', shipId });

    expect(game.getPlayer().stats.shipsSold).toBe(statsBefore + 1);
  });
});

// ============================================================================
// SPEED CONTROL COMMAND TESTS
// ============================================================================

describe('Speed Control Commands', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
  });

  describe('set_speed', () => {
    it('sets speed to normal', () => {
      const result = game.executeCommand({ type: 'set_speed', speed: 'normal' });

      expect(result.success).toBe(true);
      expect(game.getState().speed).toBe('normal');
    });

    it('sets speed to fast', () => {
      const result = game.executeCommand({ type: 'set_speed', speed: 'fast' });

      expect(result.success).toBe(true);
      expect(game.getState().speed).toBe('fast');
    });

    it('sets speed to slow', () => {
      const result = game.executeCommand({ type: 'set_speed', speed: 'slow' });

      expect(result.success).toBe(true);
      expect(game.getState().speed).toBe('slow');
    });
  });

  describe('pause', () => {
    it('pauses the game', () => {
      const result = game.executeCommand({ type: 'pause' });

      expect(result.success).toBe(true);
      expect(game.getState().paused).toBe(true);
    });
  });

  describe('resume', () => {
    it('resumes paused game', () => {
      game.executeCommand({ type: 'pause' });
      expect(game.getState().paused).toBe(true);

      const result = game.executeCommand({ type: 'resume' });

      expect(result.success).toBe(true);
      expect(game.getState().paused).toBe(false);
    });

    it('resumes already running game (idempotent)', () => {
      // Game starts paused, so resume first
      game.executeCommand({ type: 'resume' });
      expect(game.getState().paused).toBe(false);

      // Resume again - should still work
      const result = game.executeCommand({ type: 'resume' });

      expect(result.success).toBe(true);
      expect(game.getState().paused).toBe(false);
    });
  });

  describe('pause/resume cycle', () => {
    it('can pause and resume multiple times', () => {
      // Game starts paused, so first resume
      game.executeCommand({ type: 'resume' });
      expect(game.getState().paused).toBe(false);

      game.executeCommand({ type: 'pause' });
      expect(game.getState().paused).toBe(true);

      game.executeCommand({ type: 'resume' });
      expect(game.getState().paused).toBe(false);

      game.executeCommand({ type: 'pause' });
      expect(game.getState().paused).toBe(true);

      game.executeCommand({ type: 'resume' });
      expect(game.getState().paused).toBe(false);
    });
  });

  describe('initial paused state', () => {
    it('game starts paused', () => {
      const game = new Game(12345);
      expect(game.getState().paused).toBe(true);
    });
  });
});
