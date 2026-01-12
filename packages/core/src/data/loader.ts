/**
 * Data loader for game configuration
 *
 * In the core package, we provide hardcoded defaults.
 * The CLI/API can load from YAML files and override these.
 */

import type {
  Commodity,
  Location,
  StarSystem,
  TravelRoute,
  Faction,
  ShipClass,
  ExchangeRates,
  FactionReputation,
} from '../types.js';

// ============================================================================
// DEFAULT DATA (embedded for pure TS operation)
// ============================================================================

export const DEFAULT_EXCHANGE_RATES: ExchangeRates = {
  CGC: 1,
  ND: 1,
  DM: 10,
  CY: 5,
  CR: 2,
  IP: 0.5,
};

export const DEFAULT_COMMODITIES: Commodity[] = [
  // Food
  { id: 'grain', name: 'Grain', description: 'Basic foodstuffs', basePrice: 50, volumePerUnit: 1, illegal: false, category: 'food' },
  { id: 'aquafarm_products', name: 'Aquafarm Products', description: 'Javon specialty seafood', basePrice: 80, volumePerUnit: 1, illegal: false, category: 'food' },
  { id: 'livestock', name: 'Livestock', description: 'Living animals', basePrice: 200, volumePerUnit: 4, illegal: false, category: 'food' },

  // Minerals
  { id: 'ore', name: 'Ore', description: 'Raw metal ores', basePrice: 30, volumePerUnit: 2, illegal: false, category: 'minerals' },
  { id: 'precious_minerals', name: 'Precious Minerals', description: 'Rare ores for tech', basePrice: 500, volumePerUnit: 1, illegal: false, category: 'minerals' },
  { id: 'hydrocarbons', name: 'Hydrocarbons', description: 'Petrochemicals', basePrice: 75, volumePerUnit: 2, illegal: false, category: 'minerals' },

  // Manufactured
  { id: 'machinery', name: 'Machinery', description: 'Industrial equipment', basePrice: 300, volumePerUnit: 3, illegal: false, category: 'manufactured' },
  { id: 'electronics', name: 'Electronics', description: 'Consumer electronics', basePrice: 400, volumePerUnit: 1, illegal: false, category: 'manufactured' },
  { id: 'textiles', name: 'Textiles', description: 'Fabrics and clothing', basePrice: 100, volumePerUnit: 1, illegal: false, category: 'manufactured' },
  { id: 'ship_parts', name: 'Ship Parts', description: 'Starship components', basePrice: 600, volumePerUnit: 2, illegal: false, category: 'manufactured' },

  // Luxury
  { id: 'spices', name: 'Void Botanist Spices', description: 'Exotic spices from Timara', basePrice: 800, volumePerUnit: 0.5, illegal: false, category: 'luxury' },
  { id: 'luxuries', name: 'Luxury Goods', description: 'High-end consumer goods', basePrice: 500, volumePerUnit: 1, illegal: false, category: 'luxury' },

  // Fuel
  { id: 'fuel_cells', name: 'Fuel Cells', description: 'Standard starship fuel', basePrice: 100, volumePerUnit: 1, illegal: false, category: 'fuel' },
  { id: 'exotic_isotopes', name: 'Exotic Isotopes', description: 'Rare spike drive fuel', basePrice: 2000, volumePerUnit: 0.5, illegal: false, category: 'fuel' },

  // Tech
  { id: 'pretech', name: 'Pretech Artifacts', description: 'Mandate-era technology', basePrice: 5000, volumePerUnit: 1, illegal: false, category: 'tech' },
  { id: 'medical_supplies', name: 'Medical Supplies', description: 'Pharmaceuticals', basePrice: 350, volumePerUnit: 1, illegal: false, category: 'tech' },

  // Contraband
  { id: 'narcotics', name: 'Narcotics', description: 'Controlled substances', basePrice: 1500, volumePerUnit: 0.5, illegal: true, category: 'contraband' },
  { id: 'sipopa', name: 'Sipopa Extract', description: 'Artificial psyker drug', basePrice: 3000, volumePerUnit: 0.25, illegal: true, category: 'contraband' },
  { id: 'weapons', name: 'Weapons', description: 'Military armaments', basePrice: 800, volumePerUnit: 1, illegal: true, category: 'contraband' },
];

export const DEFAULT_SYSTEMS: StarSystem[] = [
  { id: 'nusantara', name: 'Nusantara System', description: 'Heart of the Golden Triangle', locations: ['javon', 'lazuna', 'serambi', 'port_nusantara', 'timara', 'celeva', 'tanjung_station'] },
  { id: 'arcadia', name: 'Arcadia', description: 'Narcos in space', locations: ['haridasva', 'plantagenia', 'fireland'] },
  { id: 'zhourao', name: 'Zhourao', description: 'Mining world', locations: ['zushan', 'mianjin'] },
  { id: 'maelstrom', name: 'Maelstrom', description: 'Pirate territory', locations: ['maelstrom_station', 'corsair_haven'] },
];

export const DEFAULT_LOCATIONS: Location[] = [
  // Nusantara System
  {
    id: 'javon', systemId: 'nusantara', name: 'Javon', description: 'Most populous moon, cultural heart',
    type: 'moon', population: 9, techLevel: 3, lawLevel: 3, dockingFee: 50,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'golden_triangle_company',
    coordinates: { x: 100, y: 150 },
    marketModifiers: { exports: ['aquafarm_products', 'textiles'], imports: ['machinery', 'electronics', 'precious_minerals'], volatility: 0.9 },
  },
  {
    id: 'lazuna', systemId: 'nusantara', name: 'Lazuna', description: 'Orbital shipyards, industrial hub',
    type: 'moon', population: 6, techLevel: 4, lawLevel: 3, dockingFee: 75,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'highbeam_multistellar',
    coordinates: { x: 130, y: 180 },
    marketModifiers: { exports: ['ship_parts', 'machinery'], imports: ['ore', 'precious_minerals', 'fuel_cells'], volatility: 0.85 },
  },
  {
    id: 'serambi', systemId: 'nusantara', name: 'Serambi', description: 'Mining moon, 12 Finger Guilds',
    type: 'moon', population: 5, techLevel: 3, lawLevel: 2, dockingFee: 40,
    fuelAvailable: true, repairAvailable: false, dominantFaction: 'twelve_finger_guilds',
    coordinates: { x: 70, y: 130 },
    marketModifiers: { exports: ['precious_minerals', 'ore'], imports: ['grain', 'machinery', 'medical_supplies'], volatility: 1.0 },
  },
  {
    id: 'port_nusantara', systemId: 'nusantara', name: 'Port Nusantara', description: 'GTTC headquarters, major trading hub',
    type: 'station', population: 7, techLevel: 3, lawLevel: 4, dockingFee: 100,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'golden_triangle_company',
    coordinates: { x: 200, y: 100 },
    marketModifiers: { exports: [], imports: ['luxuries', 'spices', 'precious_minerals'], volatility: 0.8 },
  },
  {
    id: 'timara', systemId: 'nusantara', name: 'Timara', description: 'Spices, isotopes, void botanists',
    type: 'asteroid', population: 4, techLevel: 3, lawLevel: 2, dockingFee: 30,
    fuelAvailable: true, repairAvailable: false, dominantFaction: undefined,
    coordinates: { x: 180, y: 140 },
    marketModifiers: { exports: ['spices', 'exotic_isotopes', 'hydrocarbons'], imports: ['machinery', 'electronics', 'grain'], volatility: 1.1 },
  },
  {
    id: 'celeva', systemId: 'nusantara', name: 'Celeva', description: 'Death cult, precursor artifacts',
    type: 'asteroid', population: 2, techLevel: 4, lawLevel: 1, dockingFee: 20,
    fuelAvailable: false, repairAvailable: false, dominantFaction: 'acolytes_brashkadesh',
    coordinates: { x: 220, y: 160 },
    marketModifiers: { exports: ['pretech'], imports: ['medical_supplies', 'fuel_cells'], volatility: 1.3 },
  },
  {
    id: 'tanjung_station', systemId: 'nusantara', name: 'Tanjung Station', description: '5th Legion HQ, strict law',
    type: 'station', population: 4, techLevel: 4, lawLevel: 5, dockingFee: 150,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'fifth_legion',
    coordinates: { x: 50, y: 200 },
    marketModifiers: { exports: ['weapons'], imports: ['grain', 'luxuries'], volatility: 0.7 },
  },

  // Arcadia
  {
    id: 'haridasva', systemId: 'arcadia', name: 'Haridasva', description: 'Casinos, beaches, cartel territory',
    type: 'planet', population: 8, techLevel: 3, lawLevel: 2, dockingFee: 60,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'haridasva_cartel',
    coordinates: { x: 400, y: 120 },
    marketModifiers: { exports: ['narcotics', 'luxuries'], imports: ['electronics', 'weapons', 'medical_supplies'], volatility: 1.2 },
  },
  {
    id: 'plantagenia', systemId: 'arcadia', name: 'Plantagenia', description: 'Plantations, dark underbelly',
    type: 'planet', population: 6, techLevel: 2, lawLevel: 1, dockingFee: 25,
    fuelAvailable: true, repairAvailable: false, dominantFaction: undefined,
    coordinates: { x: 430, y: 160 },
    marketModifiers: { exports: ['grain', 'livestock'], imports: ['machinery', 'weapons'], volatility: 1.0 },
  },
  {
    id: 'fireland', systemId: 'arcadia', name: 'Fireland', description: 'Remote depot, corsair presence',
    type: 'moon', population: 3, techLevel: 2, lawLevel: 1, dockingFee: 15,
    fuelAvailable: true, repairAvailable: false, dominantFaction: 'maelstrom_corsairs',
    coordinates: { x: 450, y: 100 },
    marketModifiers: { exports: ['weapons', 'narcotics'], imports: ['fuel_cells', 'grain', 'medical_supplies'], volatility: 1.4 },
  },

  // Zhourao
  {
    id: 'zushan', systemId: 'zhourao', name: 'Zushan Sultanate', description: 'Mining city-state, strict law',
    type: 'planet', population: 5, techLevel: 3, lawLevel: 4, dockingFee: 45,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'caliphate',
    coordinates: { x: 300, y: 300 },
    marketModifiers: { exports: ['ore', 'sipopa'], imports: ['machinery', 'textiles', 'luxuries'], volatility: 0.9 },
  },
  {
    id: 'mianjin', systemId: 'zhourao', name: 'Mianjin Republic', description: 'Mining city-state, liberal',
    type: 'planet', population: 5, techLevel: 3, lawLevel: 3, dockingFee: 40,
    fuelAvailable: true, repairAvailable: true, dominantFaction: undefined,
    coordinates: { x: 330, y: 330 },
    marketModifiers: { exports: ['ore', 'sipopa'], imports: ['electronics', 'luxuries', 'narcotics'], volatility: 1.0 },
  },

  // Maelstrom
  {
    id: 'maelstrom_station', systemId: 'maelstrom', name: 'Maelstrom Station', description: 'Highbeam shipyard, contested',
    type: 'station', population: 4, techLevel: 4, lawLevel: 2, dockingFee: 80,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'highbeam_multistellar',
    coordinates: { x: 150, y: 350 },
    marketModifiers: { exports: ['ship_parts'], imports: ['ore', 'precious_minerals', 'fuel_cells'], volatility: 1.3 },
  },
  {
    id: 'corsair_haven', systemId: 'maelstrom', name: 'Corsair Haven', description: 'Hidden pirate base, black market',
    type: 'station', population: 3, techLevel: 3, lawLevel: 1, dockingFee: 0,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'maelstrom_corsairs',
    coordinates: { x: 120, y: 380 },
    marketModifiers: { exports: ['weapons', 'pretech'], imports: ['narcotics', 'luxuries'], volatility: 1.5 },
  },
];

export const DEFAULT_ROUTES: TravelRoute[] = [
  // Intra-Nusantara
  { from: 'javon', to: 'lazuna', baseHours: 24, fuelCost: 2, hazardLevel: 0.05 },
  { from: 'javon', to: 'serambi', baseHours: 36, fuelCost: 3, hazardLevel: 0.05 },
  { from: 'javon', to: 'port_nusantara', baseHours: 72, fuelCost: 5, hazardLevel: 0.1 },
  { from: 'lazuna', to: 'serambi', baseHours: 24, fuelCost: 2, hazardLevel: 0.05 },
  { from: 'lazuna', to: 'port_nusantara', baseHours: 48, fuelCost: 4, hazardLevel: 0.1 },
  { from: 'port_nusantara', to: 'timara', baseHours: 36, fuelCost: 3, hazardLevel: 0.15 },
  { from: 'port_nusantara', to: 'celeva', baseHours: 48, fuelCost: 4, hazardLevel: 0.2 },
  { from: 'port_nusantara', to: 'tanjung_station', baseHours: 96, fuelCost: 7, hazardLevel: 0.05 },
  { from: 'timara', to: 'celeva', baseHours: 24, fuelCost: 2, hazardLevel: 0.15 },

  // Inter-system
  { from: 'port_nusantara', to: 'haridasva', baseHours: 168, fuelCost: 12, hazardLevel: 0.2 },
  { from: 'port_nusantara', to: 'zushan', baseHours: 168, fuelCost: 12, hazardLevel: 0.15 },
  { from: 'port_nusantara', to: 'maelstrom_station', baseHours: 120, fuelCost: 10, hazardLevel: 0.3 },
  { from: 'haridasva', to: 'plantagenia', baseHours: 48, fuelCost: 4, hazardLevel: 0.1 },
  { from: 'haridasva', to: 'fireland', baseHours: 72, fuelCost: 6, hazardLevel: 0.25 },
  { from: 'zushan', to: 'mianjin', baseHours: 36, fuelCost: 3, hazardLevel: 0.1 },
  { from: 'maelstrom_station', to: 'corsair_haven', baseHours: 24, fuelCost: 3, hazardLevel: 0.4 },
];

export const DEFAULT_FACTIONS: Faction[] = [
  { id: 'golden_triangle_company', name: 'Golden Triangle Trading Company', description: 'Caliphate-chartered monopoly', type: 'trading_company', headquarters: 'port_nusantara', tradeModifier: 0.95, relationships: {} },
  { id: 'counters_guild', name: 'Counters Guild', description: 'Banking network', type: 'trading_company', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'highbeam_multistellar', name: 'Highbeam Multistellar', description: 'Shipyard operators', type: 'trading_company', headquarters: 'lazuna', tradeModifier: 0.9, relationships: {} },
  { id: 'twelve_finger_guilds', name: '12 Finger Guilds', description: 'Mining cartel', type: 'trading_company', headquarters: 'serambi', tradeModifier: 1.1, relationships: {} },
  { id: 'caliphate', name: 'Al-Dahabian Caliphate', description: 'Great power', type: 'great_power', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'haridasva_cartel', name: 'Haridasva Cartel', description: 'Drug cartel', type: 'criminal', headquarters: 'haridasva', tradeModifier: 0.8, relationships: {} },
  { id: 'maelstrom_corsairs', name: 'Maelstrom Corsairs', description: 'Pirate fleet', type: 'criminal', headquarters: 'corsair_haven', tradeModifier: 0.75, relationships: {} },
  { id: 'fifth_legion', name: '5th Legion', description: 'Law enforcement', type: 'military', headquarters: 'tanjung_station', tradeModifier: 1.15, relationships: {} },
  { id: 'acolytes_brashkadesh', name: 'Acolytes of Brashkadesh', description: 'Death cult', type: 'religious', headquarters: 'celeva', tradeModifier: 1.0, relationships: {} },
  { id: 'cobalt_syndicate', name: 'Cobalt Syndicate', description: 'Labor union', type: 'criminal', headquarters: 'maelstrom_station', tradeModifier: 0.9, relationships: {} },
];

export const DEFAULT_SHIP_CLASSES: ShipClass[] = [
  { id: 'shuttle', name: 'Shuttle', description: 'Basic transport', cargoCapacity: 10, fuelCapacity: 5, crewMin: 1, crewMax: 2, hullPoints: 10, speed: 0.8, basePrice: 5000, maintenanceCost: 10 },
  { id: 'courier', name: 'Courier', description: 'Fast light ship', cargoCapacity: 5, fuelCapacity: 8, crewMin: 1, crewMax: 2, hullPoints: 8, speed: 1.3, basePrice: 8000, maintenanceCost: 15 },
  { id: 'worn_merchant', name: 'Worn Free Merchant', description: 'Old but serviceable', cargoCapacity: 40, fuelCapacity: 10, crewMin: 2, crewMax: 6, hullPoints: 15, speed: 1.0, basePrice: 12000, maintenanceCost: 25 },
  { id: 'free_merchant', name: 'Free Merchant', description: 'Standard trader', cargoCapacity: 50, fuelCapacity: 15, crewMin: 2, crewMax: 8, hullPoints: 25, speed: 1.0, basePrice: 50000, maintenanceCost: 40 },
  { id: 'bulk_freighter', name: 'Bulk Freighter', description: 'Maximum cargo', cargoCapacity: 100, fuelCapacity: 20, crewMin: 3, crewMax: 10, hullPoints: 30, speed: 0.7, basePrice: 80000, maintenanceCost: 60 },
];

export const DEFAULT_STARTING_REPUTATION: FactionReputation[] = [
  { factionId: 'golden_triangle_company', reputation: 0, lastInteraction: 0 },
  { factionId: 'counters_guild', reputation: 0, lastInteraction: 0 },
  { factionId: 'highbeam_multistellar', reputation: 0, lastInteraction: 0 },
  { factionId: 'twelve_finger_guilds', reputation: 0, lastInteraction: 0 },
  { factionId: 'caliphate', reputation: 0, lastInteraction: 0 },
  { factionId: 'haridasva_cartel', reputation: 0, lastInteraction: 0 },
  { factionId: 'maelstrom_corsairs', reputation: -20, lastInteraction: 0 },
  { factionId: 'fifth_legion', reputation: 10, lastInteraction: 0 },
  { factionId: 'acolytes_brashkadesh', reputation: 0, lastInteraction: 0 },
  { factionId: 'cobalt_syndicate', reputation: 0, lastInteraction: 0 },
];

/** Starting credits for new game */
export const STARTING_CREDITS = 10000;

/** Fuel price per unit */
export const FUEL_PRICE = 100;

/** Repair cost per hull point */
export const REPAIR_COST_PER_HP = 100;

/** Crew wages per day by role */
export const CREW_WAGES: Record<string, number> = {
  captain: 100,
  pilot: 75,
  engineer: 50,
  gunner: 40,
  medic: 60,
  cargo_master: 35,
  general: 20,
};
