/**
 * Economic Constraint Tests
 *
 * These tests validate data relationships and economic balance
 * without requiring simulation. Run frequently during development.
 */

import { describe, test, expect } from 'vitest';
import {
  DEFAULT_SHIP_CLASSES,
  DEFAULT_COMMODITIES,
  DEFAULT_LOCATIONS,
  DEFAULT_ROUTES,
  STARTING_CREDITS,
  CREW_WAGES,
  FUEL_PRICE,
  HQ_COSTS,
} from '../src/data/loader.js';

describe('Economic Constraints', () => {
  // ============================================================================
  // STARTUP VIABILITY
  // ============================================================================

  describe('Startup Viability', () => {
    test('starting credits can buy cheapest ship', () => {
      const cheapest = Math.min(...DEFAULT_SHIP_CLASSES.map(s => s.basePrice));
      expect(STARTING_CREDITS).toBeGreaterThanOrEqual(cheapest);
    });

    test('daily expenses < minimum possible daily profit', () => {
      const cheapestShip = DEFAULT_SHIP_CLASSES.reduce((a, b) =>
        a.basePrice < b.basePrice ? a : b
      );
      const minExpenses = CREW_WAGES.pilot + cheapestShip.maintenanceCost;

      // Find best possible trade margin
      const margins: number[] = [];
      for (const route of DEFAULT_ROUTES) {
        const fromLoc = DEFAULT_LOCATIONS.find(l => l.id === route.from);
        const toLoc = DEFAULT_LOCATIONS.find(l => l.id === route.to);
        if (!fromLoc || !toLoc) continue;

        for (const commodity of DEFAULT_COMMODITIES) {
          // Check if we can buy at from and sell at to
          const isExportFrom = fromLoc.marketModifiers.exports.includes(commodity.id);
          const isImportTo = toLoc.marketModifiers.imports.includes(commodity.id);

          if (isExportFrom && isImportTo) {
            // Price at export location is lower, at import is higher
            const buyPrice = Math.round(commodity.basePrice * 0.7);
            const sellPrice = Math.round(commodity.basePrice * 1.3);
            const margin = sellPrice - buyPrice;
            // Account for fuel cost
            const fuelCost = route.fuelCost * FUEL_PRICE;
            const netMargin = (margin * cheapestShip.cargoCapacity) - fuelCost;
            // Estimate trips per day (24h / round trip hours)
            const roundTripHours = route.baseHours * 2;
            const tripsPerDay = 24 / roundTripHours;
            const dailyProfit = netMargin * tripsPerDay;
            margins.push(dailyProfit);
          }
        }
      }

      const bestMargin = Math.max(...margins, 0);
      expect(bestMargin).toBeGreaterThan(minExpenses);
    });
  });

  // ============================================================================
  // PROGRESSION SANITY
  // ============================================================================

  describe('Progression Sanity', () => {
    test('ship prices form reasonable progression', () => {
      const sorted = [...DEFAULT_SHIP_CLASSES].sort((a, b) => a.basePrice - b.basePrice);
      for (let i = 1; i < sorted.length; i++) {
        expect(sorted[i].basePrice).toBeGreaterThan(sorted[i - 1].basePrice);
        // Higher tier ships should generally have more cargo
        // (allowing for specialty ships like courier)
        const cargoRatio = sorted[i].cargoCapacity / sorted[i - 1].cargoCapacity;
        const priceRatio = sorted[i].basePrice / sorted[i - 1].basePrice;
        // Price should not increase more than 10x without corresponding cargo
        if (priceRatio > 10) {
          expect(cargoRatio).toBeGreaterThan(1);
        }
      }
    });

    test('ship classes have valid crew requirements', () => {
      for (const ship of DEFAULT_SHIP_CLASSES) {
        expect(ship.crewMin).toBeGreaterThan(0);
        expect(ship.crewMax).toBeGreaterThanOrEqual(ship.crewMin);
      }
    });
  });

  // ============================================================================
  // HQ ECONOMICS
  // ============================================================================

  describe('HQ Economics', () => {
    test('HQ L1 cost < expected day-30 savings', () => {
      // Conservative estimate: starting with 10k, running small trades
      // A reasonable day-30 player should have ~15-20k
      const expectedDay30Credits = 15000;
      expect(HQ_COSTS.office).toBeLessThan(expectedDay30Credits);
    });

    test('HQ costs form reasonable progression', () => {
      expect(HQ_COSTS.warehouse).toBeGreaterThan(HQ_COSTS.office);
      expect(HQ_COSTS.trade_hub).toBeGreaterThan(HQ_COSTS.warehouse);
      expect(HQ_COSTS.regional_hq).toBeGreaterThan(HQ_COSTS.trade_hub);
    });

    test('HQ office cost is affordable mid-game', () => {
      // HQ should be a mid-game milestone, not early game
      // Expect player to afford it around day 20-40
      // Starting with 10k, earning ~500-1000/day profit
      const minCreditsForHQ = STARTING_CREDITS;  // Should have at least starting credits
      const maxCreditsForHQ = 50000;  // Shouldn't require too much
      expect(HQ_COSTS.office).toBeGreaterThanOrEqual(minCreditsForHQ * 0.25);  // At least 25% of starting
      expect(HQ_COSTS.office).toBeLessThan(maxCreditsForHQ);
    });

    test('HQ provides meaningful docking discount', () => {
      // At a busy trading hub, docking fees add up
      // HQ discount should save real money
      const highDockingFee = Math.max(...DEFAULT_LOCATIONS.map(l => l.dockingFee));
      const dailySavings = highDockingFee * 0.10;  // 10% discount
      // Should save at least 10 CGC/day at busiest ports
      expect(dailySavings).toBeGreaterThan(10);
    });
  });

  // ============================================================================
  // FLEET ECONOMICS
  // ============================================================================

  describe('Fleet Economics', () => {
    test('captain wage < expected route profit', () => {
      const captainWage = CREW_WAGES.captain; // 100/day

      // A decent trading ship should be able to make more than captain wage
      // even on moderate routes
      const tradingShip = DEFAULT_SHIP_CLASSES.find(s => s.cargoCapacity >= 20);
      if (!tradingShip) return;

      // Conservative profit estimate: 200 CGC/day for a small trader
      const minRouteProfit = 200;

      // After 20% captain cut, company gets 80%
      expect(minRouteProfit * 0.8).toBeGreaterThan(captainWage);
    });

    test('fleet ship can be profitable', () => {
      // Fleet ships should be able to generate positive returns eventually
      const cheapestShip = DEFAULT_SHIP_CLASSES.reduce((a, b) =>
        a.basePrice < b.basePrice ? a : b
      );

      // Assume modest daily profit of 150 CGC
      const dailyProfit = 150;
      const dailyCost = cheapestShip.maintenanceCost + CREW_WAGES.captain;
      const netDaily = dailyProfit - dailyCost;

      // Must be net positive to eventually ROI
      expect(netDaily).toBeGreaterThan(0);

      // ROI should be achievable within reasonable timeframe (< 200 days)
      const daysToROI = cheapestShip.basePrice / netDaily;
      expect(daysToROI).toBeLessThan(200);
    });

    test('larger ships have better profit potential', () => {
      const ships = [...DEFAULT_SHIP_CLASSES].sort((a, b) => a.cargoCapacity - b.cargoCapacity);
      const smallShip = ships[0];
      const largeShip = ships[ships.length - 1];

      // Profit scales with cargo capacity
      // Larger ships should have better cargo/maintenance ratio
      const smallRatio = smallShip.cargoCapacity / smallShip.maintenanceCost;
      const largeRatio = largeShip.cargoCapacity / largeShip.maintenanceCost;

      expect(largeRatio).toBeGreaterThanOrEqual(smallRatio * 0.8);  // Allow some diminishing returns
    });
  });

  // ============================================================================
  // RISK/REWARD
  // ============================================================================

  describe('Risk/Reward Balance', () => {
    test('smuggling margins > legal margins by 30%+', () => {
      const legalCommodities = DEFAULT_COMMODITIES.filter(c => !c.illegal);
      const contrabandCommodities = DEFAULT_COMMODITIES.filter(c => c.illegal);

      const avgLegalPrice = legalCommodities.reduce((s, c) => s + c.basePrice, 0) / legalCommodities.length;
      const avgContrabandPrice = contrabandCommodities.reduce((s, c) => s + c.basePrice, 0) / contrabandCommodities.length;

      // Contraband should be significantly more valuable
      expect(avgContrabandPrice).toBeGreaterThan(avgLegalPrice * 1.3);
    });
  });
});
