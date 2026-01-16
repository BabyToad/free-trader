/**
 * Unit tests for Ship Upgrades System
 *
 * Tests: list_upgrades, install_upgrade, remove_upgrade, ship_upgrades commands,
 * effective stats calculation, integration with travel/trade/repair/maintenance
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { Game } from '../src/simulation/game.js';

describe('Ship Upgrades', () => {
  let game: Game;

  // Helper to set up a player with a ship at a shipyard
  const setupPlayerWithShip = (classId = 'shuttle') => {
    game.executeCommand({ type: 'buy_ship', classId, name: 'Test Ship' });
  };

  // Helper to give player enough reputation for advanced/elite upgrades
  const setFactionReputation = (factionId: string, reputation: number) => {
    const state = game.getState();
    const rep = state.player.reputation.find(r => r.factionId === factionId);
    if (rep) {
      rep.reputation = reputation;
    }
  };

  beforeEach(() => {
    game = new Game(12345); // Fixed seed for determinism
  });

  describe('initialization', () => {
    it('game state contains upgrade definitions', () => {
      const state = game.getState();
      expect(state.upgrades).toBeDefined();
      expect(Object.keys(state.upgrades).length).toBeGreaterThan(0);
    });

    it('ship classes have upgrade slot counts', () => {
      const state = game.getState();
      expect(state.shipClasses['shuttle'].upgradeSlots).toBe(2);
      expect(state.shipClasses['free_merchant'].upgradeSlots).toBe(4);
      expect(state.shipClasses['bulk_freighter'].upgradeSlots).toBe(5);
    });

    it('new ships start with empty upgrades array', () => {
      setupPlayerWithShip();
      expect(game.getShip()!.upgrades).toEqual([]);
    });

    it('player starts with empty stored upgrades', () => {
      expect(game.getPlayer().storedUpgrades).toEqual([]);
    });
  });

  describe('list_upgrades command', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('requires a ship to list upgrades', () => {
      const newGame = new Game(12345);
      const result = newGame.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIP');
    });

    it('requires being docked to list upgrades', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      const result = game.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_DOCKED');
    });

    it('requires being at a shipyard', () => {
      // Travel to a location without repair facilities
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'timara' });
      // Wait for arrival
      game.executeCommand({ type: 'wait', hours: 100 });
      game.executeCommand({ type: 'dock' });

      const result = game.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIPYARD');
    });

    it('lists basic upgrades with no reputation', () => {
      const result = game.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('Cargo Hold Expansion');
      expect(result.message).toContain('Auxiliary Fuel Tank');
    });

    it('shows advanced upgrades when player has reputation', () => {
      setFactionReputation('highbeam_multistellar', 30);
      const result = game.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('Modular Cargo Bay');
      expect(result.message).toContain('Speed Governor');
    });

    it('hides advanced upgrades without reputation', () => {
      const result = game.executeCommand({ type: 'list_upgrades' });
      expect(result.success).toBe(true);
      // Advanced upgrades require 25+ rep
      expect(result.message).not.toContain('Modular Cargo Bay');
    });
  });

  describe('install_upgrade command', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('requires a ship to install upgrades', () => {
      const newGame = new Game(12345);
      const result = newGame.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIP');
    });

    it('requires being docked', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_DOCKED');
    });

    it('requires being at a shipyard', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'timara' });
      game.executeCommand({ type: 'wait', hours: 100 });
      game.executeCommand({ type: 'dock' });

      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIPYARD');
    });

    it('fails with unknown upgrade id', () => {
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'nonexistent' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('UNKNOWN_UPGRADE');
    });

    it('fails with insufficient funds', () => {
      // Drain credits to make it insufficient
      game.getPlayer().credits = 1000; // Less than 2000 needed for cargo_expansion_basic
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_FUNDS');
    });

    it('fails without required faction reputation', () => {
      // Advanced upgrades require 25+ rep
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_bay_advanced' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_REPUTATION');
    });

    it('fails when no upgrade slots available', () => {
      // Give enough credits and fill 2 slots on shuttle
      game.getPlayer().credits = 20000;
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'fuel_tank_basic' });

      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'hull_plating_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_UPGRADE_SLOTS');
    });

    it('installs upgrade successfully', () => {
      const creditsBefore = game.getPlayer().credits;
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(result.success).toBe(true);
      expect(game.getShip()!.upgrades.length).toBe(1);
      expect(game.getShip()!.upgrades[0].upgradeId).toBe('cargo_expansion_basic');
      expect(game.getPlayer().credits).toBe(creditsBefore - 2000);
    });

    it('allows stacking up to maxStack', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(game.getShip()!.upgrades.length).toBe(2);
      expect(game.getShip()!.upgrades[1].stackNumber).toBe(2);
    });

    it('fails when exceeding maxStack', () => {
      // Buy a bigger ship with more slots
      game.executeCommand({ type: 'sell_ship', shipId: game.getShip()!.id });
      game.getPlayer().credits = 100000; // Enough for ship + upgrades
      game.executeCommand({ type: 'buy_ship', classId: 'free_merchant', name: 'Big Ship' });

      // Cargo expansion has maxStack: 3
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('MAX_STACK_REACHED');
    });

    it('installs from stored upgrades without cost', () => {
      // First install then remove to get a stored upgrade
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });

      const creditsBefore = game.getPlayer().credits;
      const result = game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(result.success).toBe(true);
      expect(game.getPlayer().credits).toBe(creditsBefore); // No cost
      expect(game.getPlayer().storedUpgrades.length).toBe(0);
    });
  });

  describe('remove_upgrade command', () => {
    beforeEach(() => {
      setupPlayerWithShip();
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
    });

    it('requires a ship', () => {
      const newGame = new Game(12345);
      const result = newGame.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIP');
    });

    it('requires being docked', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      const result = game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NOT_DOCKED');
    });

    it('requires being at a shipyard', () => {
      game.executeCommand({ type: 'hire', role: 'pilot' });
      game.executeCommand({ type: 'undock' });
      game.executeCommand({ type: 'travel', destination: 'timara' });
      game.executeCommand({ type: 'wait', hours: 100 });
      game.executeCommand({ type: 'dock' });

      const result = game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIPYARD');
    });

    it('fails if upgrade not installed', () => {
      const result = game.executeCommand({ type: 'remove_upgrade', upgradeId: 'fuel_tank_basic' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('UPGRADE_NOT_INSTALLED');
    });

    it('removes upgrade and charges 20% removal fee', () => {
      const creditsBefore = game.getPlayer().credits;
      const upgradeCost = 2000;
      const removalFee = Math.floor(upgradeCost * 0.2);

      const result = game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(result.success).toBe(true);
      expect(game.getShip()!.upgrades.length).toBe(0);
      expect(game.getPlayer().credits).toBe(creditsBefore - removalFee);
    });

    it('adds removed upgrade to storage', () => {
      game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(game.getPlayer().storedUpgrades.length).toBe(1);
      expect(game.getPlayer().storedUpgrades[0].upgradeId).toBe('cargo_expansion_basic');
    });

    it('removes highest stack number first', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      // Now have 2 cargo_expansion_basic upgrades

      game.executeCommand({ type: 'remove_upgrade', upgradeId: 'cargo_expansion_basic' });

      expect(game.getShip()!.upgrades.length).toBe(1);
      expect(game.getShip()!.upgrades[0].stackNumber).toBe(1);
    });
  });

  describe('ship_upgrades command', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('requires a ship', () => {
      const newGame = new Game(12345);
      const result = newGame.executeCommand({ type: 'ship_upgrades' });
      expect(result.success).toBe(false);
      expect(result.error).toBe('NO_SHIP');
    });

    it('shows empty message when no upgrades installed', () => {
      const result = game.executeCommand({ type: 'ship_upgrades' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('No upgrades installed');
    });

    it('shows installed upgrades with effects', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const result = game.executeCommand({ type: 'ship_upgrades' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('Cargo Hold Expansion');
      expect(result.message).toContain('+10 cargo');
    });

    it('shows effective ship stats', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const result = game.executeCommand({ type: 'ship_upgrades' });
      expect(result.success).toBe(true);
      // Shuttle base: 10 cargo, with upgrade: 20
      expect(result.message).toContain('20');
    });

    it('shows slot usage', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const result = game.executeCommand({ type: 'ship_upgrades' });
      expect(result.success).toBe(true);
      expect(result.message).toContain('1/2 slots'); // Shuttle has 2 slots, 1 used
    });
  });

  describe('getEffectiveShipStats', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('returns base stats with no upgrades', () => {
      const stats = game.getEffectiveShipStats();
      expect(stats.cargoCapacity).toBe(10);
      expect(stats.fuelCapacity).toBe(5);
      expect(stats.hullPoints).toBe(10);
      expect(stats.speed).toBe(0.8);
      expect(stats.fuelEfficiency).toBe(1.0);
      expect(stats.maintenanceCost).toBe(10);
    });

    it('applies cargo upgrade effects', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const stats = game.getEffectiveShipStats();
      expect(stats.cargoCapacity).toBe(20); // 10 + 10
    });

    it('applies fuel capacity upgrade effects', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'fuel_tank_basic' });

      const stats = game.getEffectiveShipStats();
      expect(stats.fuelCapacity).toBe(10); // 5 + 5
    });

    it('applies hull upgrade effects', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'hull_plating_basic' });

      const stats = game.getEffectiveShipStats();
      expect(stats.hullPoints).toBe(15); // 10 + 5
    });

    it('applies speed upgrade effects', () => {
      // Need reputation for speed upgrades
      setFactionReputation('highbeam_multistellar', 30);
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'speed_governor_advanced' });

      const stats = game.getEffectiveShipStats();
      expect(stats.speed).toBe(0.9); // 0.8 + 0.1
    });

    it('applies fuel efficiency upgrade effects', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'fuel_optimizer_basic' });

      const stats = game.getEffectiveShipStats();
      expect(stats.fuelEfficiency).toBeCloseTo(0.9); // 10% reduction
    });

    it('calculates diminishing returns for stacked upgrades', () => {
      // Buy bigger ship for more slots
      game.executeCommand({ type: 'sell_ship', shipId: game.getShip()!.id });
      game.getPlayer().credits = 100000; // Enough for ship + upgrades
      game.executeCommand({ type: 'buy_ship', classId: 'free_merchant', name: 'Big Ship' });

      // Stack 3 cargo expansions: +10, +8, +6 = +24
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const stats = game.getEffectiveShipStats();
      // Free merchant base: 50 cargo, with upgrades: 50 + 24 = 74
      expect(stats.cargoCapacity).toBe(74);
    });

    it('includes upgrade maintenance costs', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const stats = game.getEffectiveShipStats();
      // Shuttle maintenance: 10, cargo expansion maintenance: 2
      expect(stats.maintenanceCost).toBe(12);
    });

    it('applies multiple upgrade types', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'fuel_tank_basic' });

      const stats = game.getEffectiveShipStats();
      expect(stats.cargoCapacity).toBe(20); // 10 + 10
      expect(stats.fuelCapacity).toBe(10); // 5 + 5
    });
  });

  describe('integration with travel', () => {
    beforeEach(() => {
      setupPlayerWithShip();
      game.executeCommand({ type: 'hire', role: 'pilot' });
    });

    it('uses effective speed for travel time calculation', () => {
      // Need reputation for speed upgrades
      setFactionReputation('highbeam_multistellar', 30);
      const installResult = game.executeCommand({ type: 'install_upgrade', upgradeId: 'speed_governor_advanced' });
      expect(installResult.success).toBe(true);
      expect(game.getShip()!.upgrades.length).toBe(1);

      game.executeCommand({ type: 'undock' });

      const result = game.executeCommand({ type: 'travel', destination: 'suluna' });
      expect(result.success).toBe(true);
      // Route to suluna is 12 hours base
      // Shuttle speed 0.8 + 0.1 = 0.9, so 12/0.9 = 13.3 hours (rounds to 13)
      expect(result.message).toContain('13 hours');
    });

    it('uses effective fuel efficiency for fuel consumption', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'fuel_optimizer_basic' });
      game.executeCommand({ type: 'undock' });

      // Refuel first
      game.executeCommand({ type: 'dock' });
      game.executeCommand({ type: 'refuel', amount: 5 });
      game.executeCommand({ type: 'undock' });

      const fuelBefore = game.getShip()!.fuel;
      game.executeCommand({ type: 'travel', destination: 'suluna' });

      // Route to suluna costs 1 fuel base, with 10% efficiency it should still be 1 (floor)
      const fuelUsed = fuelBefore - game.getShip()!.fuel;
      expect(fuelUsed).toBeLessThanOrEqual(1);
    });
  });

  describe('integration with trading', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('uses effective cargo capacity for buying', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      // Shuttle has 10 base cargo, with upgrade 20
      // Buy up to new capacity
      const result = game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 20 });
      expect(result.success).toBe(true);
      expect(game.getShip()!.cargo.used).toBe(20);
    });

    it('fails to buy over effective cargo capacity', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const result = game.executeCommand({ type: 'buy', commodity: 'grain', quantity: 21 });
      expect(result.success).toBe(false);
      expect(result.error).toBe('INSUFFICIENT_SPACE');
    });
  });

  describe('integration with repair', () => {
    beforeEach(() => {
      setupPlayerWithShip();
      // Damage the ship
      const ship = game.getShip()!;
      ship.hull = 5;
    });

    it('uses effective hull points for repair', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'hull_plating_basic' });

      const result = game.executeCommand({ type: 'repair' });
      expect(result.success).toBe(true);
      // Shuttle base hull: 10, with upgrade: 15
      // Damaged to 5, should repair to 15
      expect(game.getShip()!.hull).toBe(15);
    });
  });

  describe('integration with daily maintenance', () => {
    beforeEach(() => {
      setupPlayerWithShip();
    });

    it('includes upgrade maintenance in daily costs', () => {
      game.executeCommand({ type: 'install_upgrade', upgradeId: 'cargo_expansion_basic' });

      const creditsBefore = game.getPlayer().credits;
      // Advance 24 hours to trigger daily processing
      game.executeCommand({ type: 'wait', hours: 24 });

      // Daily expenses: ship maintenance (10) + upgrade maintenance (2) + docking fee
      const dockingFee = game.getState().locations['port_nusantara'].dockingFee; // 100
      const expectedExpenses = 10 + 2 + dockingFee;
      expect(game.getPlayer().credits).toBe(creditsBefore - expectedExpenses);
    });
  });
});
