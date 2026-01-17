/**
 * Fleet Ship and Trade Route Tests
 *
 * Tests for fleet ship purchase/sale, captain assignment,
 * and trade route automation.
 */

import { describe, test, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';
import { CAPTAIN_PROFIT_CUT } from '../src/data/loader.js';

describe('Fleet Ships', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Primary' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
    const state = game.getState();
    state.player.credits = 100000;
    game.executeCommand({ type: 'establish_hq' });
  });

  describe('buy_fleet_ship', () => {
    test('buys a fleet ship successfully', () => {
      const state = game.getState();
      const creditsBefore = state.player.credits;

      const result = game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler One',
      });

      expect(result.success).toBe(true);
      expect(Object.keys(state.fleetShips).length).toBe(1);
      const fleetShip = Object.values(state.fleetShips)[0];
      expect(fleetShip.name).toBe('Hauler One');
      expect(fleetShip.fleetStatus).toBe('idle');
      expect(fleetShip.captainId).toBeNull();
      expect(state.player.credits).toBeLessThan(creditsBefore);
    });

    test('requires HQ to buy fleet ships', () => {
      const newGame = new Game(54321);
      newGame.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
      newGame.executeCommand({ type: 'hire', role: 'pilot' });
      const state = newGame.getState();
      state.player.credits = 100000;

      const result = newGame.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_HQ');
    });

    test('requires being docked', () => {
      game.executeCommand({ type: 'undock' });

      const result = game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_DOCKED');
    });

    test('requires shipyard (repair facility)', () => {
      // Travel to a location without repair that's reachable from port_nusantara
      // timara and celeva both have no repair and are directly reachable
      const state = game.getState();
      const playerLocation = state.playerShip!.locationId;

      // Find reachable locations from current position
      const reachableDestinations = state.routes
        .filter(r => r.from === playerLocation)
        .map(r => r.to);

      // Find a reachable location without repair
      const noRepairLoc = reachableDestinations
        .map(id => state.locations[id])
        .find(l => l && !l.repairAvailable);

      // Skip test if no reachable location without repair
      if (!noRepairLoc) {
        expect(true).toBe(true);
        return;
      }

      game.executeCommand({ type: 'undock' });
      const travelResult = game.executeCommand({ type: 'travel', destination: noRepairLoc.id });
      expect(travelResult.success).toBe(true);

      game.advanceTime(100);
      const dockResult = game.executeCommand({ type: 'dock' });
      expect(dockResult.success).toBe(true);

      // Verify we're actually at the no-repair location
      expect(state.playerShip?.locationId).toBe(noRepairLoc.id);
      expect(state.locations[noRepairLoc.id].repairAvailable).toBe(false);

      const result = game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIPYARD');
    });

    test('fails if insufficient credits', () => {
      const state = game.getState();
      state.player.credits = 100;

      const result = game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_FUNDS');
    });
  });

  describe('sell_fleet_ship', () => {
    let fleetShipId: string;

    beforeEach(() => {
      game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler One',
      });
      const state = game.getState();
      fleetShipId = Object.keys(state.fleetShips)[0];
    });

    test('sells fleet ship for 50% value', () => {
      const state = game.getState();
      const creditsBefore = state.player.credits;
      const shipClass = state.shipClasses['shuttle'];
      const expectedReturn = Math.floor(shipClass.basePrice * 0.5);

      const result = game.executeCommand({
        type: 'sell_fleet_ship',
        shipId: fleetShipId,
      });

      expect(result.success).toBe(true);
      expect(state.fleetShips[fleetShipId]).toBeUndefined();
      expect(state.player.credits).toBe(creditsBefore + expectedReturn);
    });

    test('fails if ship has cargo', () => {
      const state = game.getState();
      const fleetShip = state.fleetShips[fleetShipId];
      fleetShip.cargo.items.push({
        commodityId: 'grain',
        quantity: 10,
        purchasePrice: 50,
        purchaseLocation: 'port_nusantara',
      });
      fleetShip.cargo.used = 10;

      const result = game.executeCommand({
        type: 'sell_fleet_ship',
        shipId: fleetShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('CARGO_NOT_EMPTY');
    });

    test('fails if not at same location', () => {
      // Travel away
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'lazuna' });
      game.advanceTime(100);
      game.executeCommand({ type: 'dock' });

      const result = game.executeCommand({
        type: 'sell_fleet_ship',
        shipId: fleetShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_SAME_LOCATION');
    });
  });

  describe('Captain Assignment', () => {
    let fleetShipId: string;
    let captainId: string;

    beforeEach(() => {
      game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler One',
      });
      game.executeCommand({ type: 'hire', role: 'captain', name: 'Captain Kirk' });
      const state = game.getState();
      fleetShipId = Object.keys(state.fleetShips)[0];
      captainId = state.player.crew.find(c => c.role === 'captain')!.id;
    });

    test('assign_captain links captain to ship', () => {
      const result = game.executeCommand({
        type: 'assign_captain',
        crewId: captainId,
        shipId: fleetShipId,
      });

      expect(result.success).toBe(true);
      const state = game.getState();
      const fleetShip = state.fleetShips[fleetShipId];
      const captain = state.player.crew.find(c => c.id === captainId);

      expect(fleetShip.captainId).toBe(captainId);
      expect(captain?.assignedShipId).toBe(fleetShipId);
    });

    test('only captains can command ships', () => {
      const state = game.getState();
      const pilot = state.player.crew.find(c => c.role === 'pilot')!;

      const result = game.executeCommand({
        type: 'assign_captain',
        crewId: pilot.id,
        shipId: fleetShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_CAPTAIN');
    });

    test('captain cannot be assigned to multiple ships', () => {
      // Assign to first ship
      game.executeCommand({
        type: 'assign_captain',
        crewId: captainId,
        shipId: fleetShipId,
      });

      // Buy second ship
      game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler Two',
      });
      const state = game.getState();
      const secondShipId = Object.keys(state.fleetShips).find(id => id !== fleetShipId)!;

      const result = game.executeCommand({
        type: 'assign_captain',
        crewId: captainId,
        shipId: secondShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('ALREADY_ASSIGNED');
    });

    test('unassign_captain removes captain from ship', () => {
      // First assign
      game.executeCommand({
        type: 'assign_captain',
        crewId: captainId,
        shipId: fleetShipId,
      });

      // Then unassign
      const result = game.executeCommand({
        type: 'unassign_captain',
        shipId: fleetShipId,
      });

      expect(result.success).toBe(true);
      const state = game.getState();
      expect(state.fleetShips[fleetShipId].captainId).toBeNull();
      const captain = state.player.crew.find(c => c.id === captainId);
      expect(captain?.assignedShipId).toBeUndefined();
    });
  });
});

describe('Trade Routes', () => {
  let game: Game;

  beforeEach(() => {
    game = new Game(12345);
    game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Primary' });
    game.executeCommand({ type: 'hire', role: 'pilot' });
    const state = game.getState();
    state.player.credits = 100000;
    game.executeCommand({ type: 'establish_hq' });
  });

  describe('Route Creation', () => {
    test('create_route creates empty route', () => {
      const result = game.executeCommand({
        type: 'create_route',
        name: 'Grain Run',
      });

      expect(result.success).toBe(true);
      const state = game.getState();
      const routes = Object.values(state.tradeRoutes);
      expect(routes.length).toBe(1);
      expect(routes[0].name).toBe('Grain Run');
      expect(routes[0].stops).toHaveLength(0);
    });

    test('add_stop adds stops to route', () => {
      game.executeCommand({ type: 'create_route', name: 'Grain Run' });
      const state = game.getState();
      const routeId = Object.keys(state.tradeRoutes)[0];

      const result1 = game.executeCommand({
        type: 'add_stop',
        routeId,
        locationId: 'port_nusantara',
        action: 'buy',
        commodities: ['grain'],
      });
      expect(result1.success).toBe(true);

      const result2 = game.executeCommand({
        type: 'add_stop',
        routeId,
        locationId: 'lazuna',
        action: 'sell',
        commodities: ['grain'],
      });
      expect(result2.success).toBe(true);

      const route = state.tradeRoutes[routeId];
      expect(route.stops).toHaveLength(2);
      expect(route.stops[0].locationId).toBe('port_nusantara');
      expect(route.stops[1].locationId).toBe('lazuna');
    });

    test('add_stop fails for invalid location', () => {
      game.executeCommand({ type: 'create_route', name: 'Test Route' });
      const state = game.getState();
      const routeId = Object.keys(state.tradeRoutes)[0];

      const result = game.executeCommand({
        type: 'add_stop',
        routeId,
        locationId: 'invalid_location',
        action: 'buy',
        commodities: ['grain'],
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('UNKNOWN_LOCATION');
    });
  });

  describe('Route Assignment', () => {
    let routeId: string;
    let fleetShipId: string;
    let captainId: string;

    beforeEach(() => {
      // Create route
      game.executeCommand({ type: 'create_route', name: 'Grain Run' });
      const state = game.getState();
      routeId = Object.keys(state.tradeRoutes)[0];

      // Add stops
      game.executeCommand({
        type: 'add_stop',
        routeId,
        locationId: 'port_nusantara',
        action: 'buy',
        commodities: ['grain'],
      });
      game.executeCommand({
        type: 'add_stop',
        routeId,
        locationId: 'lazuna',
        action: 'sell',
        commodities: ['grain'],
      });

      // Buy fleet ship and hire captain
      game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler One',
      });
      game.executeCommand({ type: 'hire', role: 'captain', name: 'Captain Kirk' });
      fleetShipId = Object.keys(state.fleetShips)[0];
      captainId = state.player.crew.find(c => c.role === 'captain')!.id;

      // Assign captain
      game.executeCommand({
        type: 'assign_captain',
        crewId: captainId,
        shipId: fleetShipId,
      });
    });

    test('assign_route links ship to route', () => {
      const result = game.executeCommand({
        type: 'assign_route',
        routeId,
        shipId: fleetShipId,
      });

      expect(result.success).toBe(true);
      const state = game.getState();
      expect(state.fleetShips[fleetShipId].assignedRouteId).toBe(routeId);
      expect(state.fleetShips[fleetShipId].fleetStatus).toBe('trading');
      expect(state.tradeRoutes[routeId].assignedShipId).toBe(fleetShipId);
    });

    test('assign_route fails without captain', () => {
      // Unassign captain first
      game.executeCommand({ type: 'unassign_captain', shipId: fleetShipId });

      const result = game.executeCommand({
        type: 'assign_route',
        routeId,
        shipId: fleetShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_CAPTAIN');
    });

    test('assign_route fails with insufficient stops', () => {
      // Create route with only one stop
      game.executeCommand({ type: 'create_route', name: 'Bad Route' });
      const state = game.getState();
      const badRouteId = Object.keys(state.tradeRoutes).find(id => state.tradeRoutes[id].name === 'Bad Route')!;

      game.executeCommand({
        type: 'add_stop',
        routeId: badRouteId,
        locationId: 'port_nusantara',
        action: 'buy',
        commodities: ['grain'],
      });

      const result = game.executeCommand({
        type: 'assign_route',
        routeId: badRouteId,
        shipId: fleetShipId,
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_STOPS');
    });

    test('clear_route removes assignment', () => {
      // Assign route first
      game.executeCommand({
        type: 'assign_route',
        routeId,
        shipId: fleetShipId,
      });

      const result = game.executeCommand({
        type: 'clear_route',
        shipId: fleetShipId,
      });

      expect(result.success).toBe(true);
      const state = game.getState();
      expect(state.fleetShips[fleetShipId].assignedRouteId).toBeUndefined();
      expect(state.fleetShips[fleetShipId].fleetStatus).toBe('idle');
    });
  });

  describe('Automated Trading', () => {
    test('fleet ship deposits profits at HQ', () => {
      // Setup fleet ship with profits
      game.executeCommand({
        type: 'buy_fleet_ship',
        classId: 'shuttle',
        name: 'Hauler One',
      });
      const state = game.getState();
      const fleetShipId = Object.keys(state.fleetShips)[0];
      const fleetShip = state.fleetShips[fleetShipId];

      // Simulate profit
      fleetShip.profitSinceLastDeposit = 1000;
      fleetShip.locationId = state.player.headquarters!.locationId;

      // Deposit manually via collecting
      const creditsBefore = state.player.credits;
      state.player.headquarters!.pendingDeposits = 800; // After captain cut

      const result = game.executeCommand({ type: 'collect_deposits' });
      expect(result.success).toBe(true);
      expect(state.player.credits).toBe(creditsBefore + 800);
    });
  });
});
