/**
 * Quick Buy/Sell Handler Tests
 *
 * Tests the business logic for Quick Buy and Quick Sell operations.
 * These test the calculation logic without full component rendering.
 */

import { describe, it, expect } from 'vitest';

// Types matching the UI's internal state
interface MarketItem {
  commodityId: string;
  name: string;
  price: number;
  inCargo: number;
}

interface ShipDisplay {
  cargo: number;
  maxCargo: number;
}

interface GameDisplay {
  credits: number;
  ship: ShipDisplay | undefined;
}

/**
 * Calculate Quick Buy quantity
 * Extracted from App.tsx handleQuickBuy logic
 */
function calculateQuickBuyQuantity(
  selectedCommodity: string | null,
  marketItems: MarketItem[],
  display: GameDisplay | undefined
): number {
  if (!selectedCommodity) return 0;

  const item = marketItems.find(i => i.commodityId === selectedCommodity);
  if (!item || !display?.ship) return 0;

  const maxAffordable = Math.floor(display.credits / item.price);
  const cargoSpace = display.ship.maxCargo - display.ship.cargo;
  const quantity = Math.min(maxAffordable, cargoSpace, 10);

  return Math.max(0, quantity);
}

/**
 * Calculate Quick Sell quantity
 * Extracted from App.tsx handleQuickSell logic
 */
function calculateQuickSellQuantity(
  selectedCommodity: string | null,
  marketItems: MarketItem[]
): number {
  if (!selectedCommodity) return 0;

  const item = marketItems.find(i => i.commodityId === selectedCommodity);
  if (!item || item.inCargo === 0) return 0;

  return item.inCargo;
}

describe('Quick Buy Logic', () => {
  const baseMarketItems: MarketItem[] = [
    { commodityId: 'grain', name: 'Grain', price: 50, inCargo: 0 },
    { commodityId: 'fuel_cells', name: 'Fuel Cells', price: 100, inCargo: 5 },
    { commodityId: 'luxury', name: 'Luxury Goods', price: 500, inCargo: 0 },
  ];

  const baseDisplay: GameDisplay = {
    credits: 1000,
    ship: { cargo: 5, maxCargo: 20 },
  };

  describe('Quantity Calculation', () => {
    it('returns 0 when no commodity selected', () => {
      const result = calculateQuickBuyQuantity(null, baseMarketItems, baseDisplay);
      expect(result).toBe(0);
    });

    it('returns 0 when commodity not in market', () => {
      const result = calculateQuickBuyQuantity('unknown', baseMarketItems, baseDisplay);
      expect(result).toBe(0);
    });

    it('returns 0 when no ship', () => {
      const display = { credits: 1000, ship: undefined };
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, display);
      expect(result).toBe(0);
    });

    it('limits to 10 units by default', () => {
      // 1000 credits, 50 price = can afford 20
      // 15 cargo space = can hold 15
      // Should cap at 10
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, baseDisplay);
      expect(result).toBe(10);
    });

    it('limits by affordable quantity when less than 10', () => {
      // 200 credits, 50 price = can afford 4
      const display = { credits: 200, ship: { cargo: 0, maxCargo: 20 } };
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, display);
      expect(result).toBe(4);
    });

    it('limits by cargo space when less than 10', () => {
      // Plenty of credits, but only 3 cargo space
      const display = { credits: 5000, ship: { cargo: 17, maxCargo: 20 } };
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, display);
      expect(result).toBe(3);
    });

    it('returns 0 when cannot afford any', () => {
      const display = { credits: 49, ship: { cargo: 0, maxCargo: 20 } };
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, display);
      expect(result).toBe(0);
    });

    it('returns 0 when cargo is full', () => {
      const display = { credits: 5000, ship: { cargo: 20, maxCargo: 20 } };
      const result = calculateQuickBuyQuantity('grain', baseMarketItems, display);
      expect(result).toBe(0);
    });

    it('handles expensive commodities correctly', () => {
      // 1000 credits, 500 price = can afford 2
      const result = calculateQuickBuyQuantity('luxury', baseMarketItems, baseDisplay);
      expect(result).toBe(2);
    });
  });
});

describe('Quick Sell Logic', () => {
  describe('Quantity Calculation', () => {
    it('returns 0 when no commodity selected', () => {
      const result = calculateQuickSellQuantity(null, []);
      expect(result).toBe(0);
    });

    it('returns 0 when commodity not in market', () => {
      const items: MarketItem[] = [
        { commodityId: 'grain', name: 'Grain', price: 50, inCargo: 5 },
      ];
      const result = calculateQuickSellQuantity('unknown', items);
      expect(result).toBe(0);
    });

    it('returns 0 when no cargo of selected commodity', () => {
      const items: MarketItem[] = [
        { commodityId: 'grain', name: 'Grain', price: 50, inCargo: 0 },
      ];
      const result = calculateQuickSellQuantity('grain', items);
      expect(result).toBe(0);
    });

    it('returns full cargo quantity', () => {
      const items: MarketItem[] = [
        { commodityId: 'grain', name: 'Grain', price: 50, inCargo: 15 },
      ];
      const result = calculateQuickSellQuantity('grain', items);
      expect(result).toBe(15);
    });

    it('returns correct quantity for specific commodity', () => {
      const items: MarketItem[] = [
        { commodityId: 'grain', name: 'Grain', price: 50, inCargo: 5 },
        { commodityId: 'fuel_cells', name: 'Fuel Cells', price: 100, inCargo: 10 },
        { commodityId: 'luxury', name: 'Luxury Goods', price: 500, inCargo: 2 },
      ];
      expect(calculateQuickSellQuantity('grain', items)).toBe(5);
      expect(calculateQuickSellQuantity('fuel_cells', items)).toBe(10);
      expect(calculateQuickSellQuantity('luxury', items)).toBe(2);
    });
  });
});

describe('Selected Commodity State', () => {
  it('Quick Buy requires selected commodity', () => {
    // This tests that the handler checks for selection
    const result = calculateQuickBuyQuantity(
      null, // No selection
      [{ commodityId: 'grain', name: 'Grain', price: 50, inCargo: 0 }],
      { credits: 1000, ship: { cargo: 0, maxCargo: 20 } }
    );
    expect(result).toBe(0);
  });

  it('Quick Sell requires selected commodity', () => {
    const result = calculateQuickSellQuantity(
      null, // No selection
      [{ commodityId: 'grain', name: 'Grain', price: 50, inCargo: 10 }]
    );
    expect(result).toBe(0);
  });

  it('Quick Buy works with valid selection', () => {
    const result = calculateQuickBuyQuantity(
      'grain',
      [{ commodityId: 'grain', name: 'Grain', price: 50, inCargo: 0 }],
      { credits: 1000, ship: { cargo: 0, maxCargo: 20 } }
    );
    expect(result).toBe(10);
  });

  it('Quick Sell works with valid selection', () => {
    const result = calculateQuickSellQuantity(
      'grain',
      [{ commodityId: 'grain', name: 'Grain', price: 50, inCargo: 10 }]
    );
    expect(result).toBe(10);
  });
});
