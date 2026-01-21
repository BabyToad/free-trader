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
  ShipUpgrade,
  ExchangeRates,
  FactionReputation,
  HQLevel,
  CreditTier,
  CreditEventType,
  Lender,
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
  { id: 'food', name: 'Processed Food', description: 'Generic packaged foods', basePrice: 40, volumePerUnit: 1, illegal: false, category: 'food' },

  // Minerals
  { id: 'ore', name: 'Ore', description: 'Raw metal ores', basePrice: 30, volumePerUnit: 2, illegal: false, category: 'minerals' },
  { id: 'precious_minerals', name: 'Precious Minerals', description: 'Rare ores for tech', basePrice: 500, volumePerUnit: 1, illegal: false, category: 'minerals' },
  { id: 'hydrocarbons', name: 'Hydrocarbons', description: 'Petrochemicals', basePrice: 75, volumePerUnit: 2, illegal: false, category: 'minerals' },
  { id: 'transplutonic_ore', name: 'Transplutonic Ores', description: 'Ultra-heavy elements for metallurgy', basePrice: 700, volumePerUnit: 3, illegal: false, category: 'minerals' },
  { id: 'industrial_solvents', name: 'Industrial Solvents', description: 'Exotic chemical solvents', basePrice: 150, volumePerUnit: 2, illegal: false, category: 'minerals' },
  { id: 'industrial_gases', name: 'Industrial Gases', description: 'Rare gases for industry', basePrice: 200, volumePerUnit: 2, illegal: false, category: 'minerals' },
  { id: 'water', name: 'Water', description: 'Pure water - precious on Arcadia', basePrice: 25, volumePerUnit: 2, illegal: false, category: 'minerals' },

  // Manufactured
  { id: 'machinery', name: 'Machinery', description: 'Industrial equipment', basePrice: 300, volumePerUnit: 3, illegal: false, category: 'manufactured' },
  { id: 'electronics', name: 'Electronics', description: 'Consumer electronics', basePrice: 400, volumePerUnit: 1, illegal: false, category: 'manufactured' },
  { id: 'textiles', name: 'Textiles', description: 'Fabrics and clothing', basePrice: 100, volumePerUnit: 1, illegal: false, category: 'manufactured' },
  { id: 'ship_parts', name: 'Ship Parts', description: 'Starship components', basePrice: 600, volumePerUnit: 2, illegal: false, category: 'manufactured' },
  { id: 'tools', name: 'Tools', description: 'Hand tools and small equipment', basePrice: 120, volumePerUnit: 1, illegal: false, category: 'manufactured' },
  { id: 'life_support', name: 'Life Support Systems', description: 'Atmospheric processors', basePrice: 450, volumePerUnit: 3, illegal: false, category: 'manufactured' },
  { id: 'salvage', name: 'Salvage', description: 'Recovered ship components', basePrice: 180, volumePerUnit: 2, illegal: false, category: 'manufactured' },

  // Luxury
  { id: 'spices', name: 'Void Botanist Spices', description: 'Exotic spices from Timara', basePrice: 800, volumePerUnit: 0.5, illegal: false, category: 'luxury' },
  { id: 'art', name: 'Art & Antiquities', description: 'Cultural artifacts and fine art', basePrice: 1000, volumePerUnit: 1, illegal: false, category: 'luxury' },
  { id: 'luxuries', name: 'Luxury Goods', description: 'High-end consumer goods', basePrice: 500, volumePerUnit: 1, illegal: false, category: 'luxury' },
  { id: 'fine_liquor', name: 'Fine Liquor', description: 'Arcadia premium spirits', basePrice: 350, volumePerUnit: 1, illegal: false, category: 'luxury' },

  // Fuel
  { id: 'fuel_cells', name: 'Fuel Cells', description: 'Standard starship fuel', basePrice: 100, volumePerUnit: 1, illegal: false, category: 'fuel' },
  { id: 'exotic_isotopes', name: 'Exotic Isotopes', description: 'Rare spike drive fuel', basePrice: 2000, volumePerUnit: 0.5, illegal: false, category: 'fuel' },

  // Tech
  { id: 'pretech', name: 'Pretech Artifacts', description: 'Mandate-era technology', basePrice: 5000, volumePerUnit: 1, illegal: false, category: 'tech' },
  { id: 'medical_supplies', name: 'Medical Supplies', description: 'Pharmaceuticals', basePrice: 350, volumePerUnit: 1, illegal: false, category: 'tech' },
  { id: 'biosynths', name: 'Biosynths', description: 'Synthetic biological components', basePrice: 550, volumePerUnit: 1, illegal: false, category: 'tech' },
  { id: 'drone_swarms', name: 'Drone Swarms', description: 'Autonomous robotic systems', basePrice: 750, volumePerUnit: 2, illegal: false, category: 'tech' },
  { id: 'photonics', name: 'Photonics', description: 'Advanced optical components', basePrice: 480, volumePerUnit: 1, illegal: false, category: 'tech' },

  // Contraband
  { id: 'narcotics', name: 'Narcotics', description: 'Controlled substances', basePrice: 1500, volumePerUnit: 0.5, illegal: true, category: 'contraband' },
  { id: 'sipopa', name: 'Sipopa Extract', description: 'Artificial psyker drug', basePrice: 3000, volumePerUnit: 0.25, illegal: true, category: 'contraband' },
  { id: 'weapons', name: 'Weapons', description: 'Military armaments', basePrice: 800, volumePerUnit: 1, illegal: true, category: 'contraband' },
  { id: 'slaves', name: 'Indentured Contracts', description: 'Human trafficking', basePrice: 2000, volumePerUnit: 4, illegal: true, category: 'contraband' },
];

export const DEFAULT_SYSTEMS: StarSystem[] = [
  { id: 'nusantara', name: 'Nusantara System', description: 'Heart of the Golden Triangle. Gas giant Ashtari with populated moons, plus an asteroid belt.', locations: ['javon', 'lazuna', 'serambi', 'port_nusantara', 'timara', 'celeva', 'tanjung_station', 'suluna', 'maelstrom_station', 'corsair_haven'] },
  { id: 'arcadia', name: 'Arcadia', description: 'Narcos in space. Drug trade, casinos, plantation economy.', locations: ['haridasva', 'plantagenia', 'qingqiu', 'fireland'] },
  { id: 'zhourao', name: 'Zhourao', description: 'Mining world with competing city-states. Source of sipopa plants.', locations: ['zushan', 'mianjin', 'yaluo'] },
  { id: 'bharat', name: 'Bharat System', description: 'High population world. Major labor source and manufacturing hub.', locations: ['bharat'] },
];

export const DEFAULT_LOCATIONS: Location[] = [
  // Nusantara System
  {
    id: 'javon', systemId: 'nusantara', name: 'Javon', description: 'Terraformed ocean moon with cloud spires. Ashen Knives HQ.',
    type: 'moon', population: 9, techLevel: 4, lawLevel: 3, dockingFee: 50,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'ashen_knives',
    coordinates: { x: 100, y: 150 },
    marketModifiers: { exports: ['aquafarm_products', 'textiles', 'biosynths'], imports: ['machinery', 'electronics', 'precious_minerals'], volatility: 0.9 },
  },
  {
    id: 'lazuna', systemId: 'nusantara', name: 'Lazuna', description: 'Orbital shipyards, industrial hub',
    type: 'moon', population: 6, techLevel: 4, lawLevel: 3, dockingFee: 75,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'highbeam_multistellar',
    coordinates: { x: 130, y: 180 },
    marketModifiers: { exports: ['ship_parts', 'machinery', 'life_support', 'drone_swarms'], imports: ['ore', 'precious_minerals', 'fuel_cells', 'photonics'], volatility: 0.85 },
  },
  {
    id: 'serambi', systemId: 'nusantara', name: 'Serambi', description: 'Mining moon, 12 Finger Guilds',
    type: 'moon', population: 5, techLevel: 3, lawLevel: 2, dockingFee: 40,
    fuelAvailable: true, repairAvailable: false, dominantFaction: 'twelve_finger_guilds',
    coordinates: { x: 70, y: 130 },
    marketModifiers: { exports: ['precious_minerals', 'ore', 'transplutonic_ore'], imports: ['food', 'machinery', 'medical_supplies'], volatility: 1.0 },
  },
  {
    id: 'port_nusantara', systemId: 'nusantara', name: 'Port Nusantara', description: 'GTTC headquarters, major trading hub',
    type: 'station', population: 7, techLevel: 3, lawLevel: 4, dockingFee: 100,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'golden_triangle_company',
    coordinates: { x: 200, y: 100 },
    marketModifiers: { exports: [], imports: ['luxuries', 'spices', 'precious_minerals'], volatility: 0.8 },
  },
  {
    id: 'timara', systemId: 'nusantara', name: 'Timara', description: 'Void botanist settlement with Precursor Grail device',
    type: 'asteroid', population: 4, techLevel: 5, lawLevel: 2, dockingFee: 30,
    fuelAvailable: true, repairAvailable: false, dominantFaction: undefined,
    coordinates: { x: 180, y: 140 },
    marketModifiers: { exports: ['spices', 'exotic_isotopes', 'hydrocarbons', 'industrial_solvents', 'industrial_gases'], imports: ['machinery', 'electronics', 'food'], volatility: 1.1 },
  },
  {
    id: 'celeva', systemId: 'nusantara', name: 'Celeva', description: 'Mortuary Cult catacombs, diamond souls',
    type: 'asteroid', population: 2, techLevel: 4, lawLevel: 1, dockingFee: 20,
    fuelAvailable: false, repairAvailable: false, dominantFaction: 'mortuary_cult',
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
    marketModifiers: { exports: ['narcotics', 'luxuries', 'fine_liquor'], imports: ['electronics', 'weapons', 'medical_supplies', 'water'], volatility: 1.2 },
  },
  {
    id: 'plantagenia', systemId: 'arcadia', name: 'Plantagenia', description: 'Plantations, dark underbelly',
    type: 'planet', population: 6, techLevel: 2, lawLevel: 1, dockingFee: 25,
    fuelAvailable: true, repairAvailable: false, dominantFaction: undefined,
    coordinates: { x: 430, y: 160 },
    marketModifiers: { exports: ['grain', 'livestock'], imports: ['machinery', 'weapons'], volatility: 1.0 },
  },
  {
    id: 'fireland', systemId: 'arcadia', name: 'Fireland Supply Depot', description: 'Frontier wilderness with Cobalt Syndicate supply depot',
    type: 'settlement', population: 3, techLevel: 2, lawLevel: 1, dockingFee: 15,
    fuelAvailable: true, repairAvailable: false, dominantFaction: 'cobalt_syndicate',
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

  // Ashtari Cloud (within Nusantara, the gas giant)
  {
    id: 'suluna', systemId: 'nusantara', name: 'Suluna', description: 'Pirate haven shipyard. Gray market modifications.',
    type: 'planetoid', population: 4, techLevel: 3, lawLevel: 1, dockingFee: 25,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'cobalt_syndicate',
    coordinates: { x: 190, y: 90 },
    marketModifiers: { exports: ['ship_parts', 'weapons', 'salvage'], imports: ['ore', 'fuel_cells', 'food'], volatility: 1.2 },
  },
  {
    id: 'maelstrom_station', systemId: 'nusantara', name: 'Maelstrom Station', description: 'Highbeam Multistellar shipyard in the Ashtari Cloud. Contested space.',
    type: 'station', population: 4, techLevel: 4, lawLevel: 2, dockingFee: 80,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'highbeam_multistellar',
    coordinates: { x: 50, y: 180 },
    marketModifiers: { exports: ['ship_parts'], imports: ['ore', 'precious_minerals', 'fuel_cells'], volatility: 1.3 },
  },
  {
    id: 'corsair_haven', systemId: 'nusantara', name: 'Corsair Haven', description: 'Hidden pirate base deep in the Ashtari Cloud storm. Black market hub.',
    type: 'station', population: 3, techLevel: 3, lawLevel: 1, dockingFee: 0,
    fuelAvailable: true, repairAvailable: true, dominantFaction: 'maelstrom_corsairs',
    coordinates: { x: 30, y: 200 },
    marketModifiers: { exports: ['weapons', 'pretech', 'salvage'], imports: ['narcotics', 'luxuries', 'medical_supplies'], volatility: 1.5 },
  },

  // Arcadia - additional location
  {
    id: 'qingqiu', systemId: 'arcadia', name: 'Qingqiu', description: 'Mountain region with Ming-dynasty culture. Union Triad presence.',
    type: 'settlement', population: 5, techLevel: 3, lawLevel: 2, dockingFee: 35,
    fuelAvailable: true, repairAvailable: false, dominantFaction: 'union_triad',
    coordinates: { x: 420, y: 180 },
    marketModifiers: { exports: ['textiles', 'luxuries'], imports: ['electronics', 'weapons', 'machinery'], volatility: 1.0 },
  },

  // Zhourao - additional location
  {
    id: 'yaluo', systemId: 'zhourao', name: 'League of Yaluo', description: 'Mining confederation. Broke from Mianjin oligarchs.',
    type: 'planet', population: 4, techLevel: 3, lawLevel: 2, dockingFee: 35,
    fuelAvailable: true, repairAvailable: true, dominantFaction: undefined,
    coordinates: { x: 360, y: 300 },
    marketModifiers: { exports: ['ore', 'precious_minerals'], imports: ['machinery', 'grain', 'electronics'], volatility: 1.1 },
  },

  // Bharat System
  {
    id: 'bharat', systemId: 'bharat', name: 'Bharat', description: 'Massive population world. Labor export and manufacturing.',
    type: 'planet', population: 10, techLevel: 3, lawLevel: 3, dockingFee: 40,
    fuelAvailable: true, repairAvailable: true, dominantFaction: undefined,
    coordinates: { x: 500, y: 300 },
    marketModifiers: { exports: ['textiles', 'tools', 'slaves'], imports: ['food', 'electronics', 'luxuries'], volatility: 0.9 },
  },
];

export const DEFAULT_ROUTES: TravelRoute[] = [
  // Intra-Nusantara (moons and belt)
  { from: 'javon', to: 'lazuna', baseHours: 24, fuelCost: 2, hazardLevel: 0.05 },
  { from: 'javon', to: 'serambi', baseHours: 36, fuelCost: 3, hazardLevel: 0.05 },
  { from: 'javon', to: 'port_nusantara', baseHours: 72, fuelCost: 5, hazardLevel: 0.1 },
  { from: 'lazuna', to: 'serambi', baseHours: 24, fuelCost: 2, hazardLevel: 0.05 },
  { from: 'lazuna', to: 'port_nusantara', baseHours: 48, fuelCost: 4, hazardLevel: 0.1 },
  { from: 'port_nusantara', to: 'timara', baseHours: 36, fuelCost: 3, hazardLevel: 0.15 },
  { from: 'port_nusantara', to: 'celeva', baseHours: 48, fuelCost: 4, hazardLevel: 0.2 },
  { from: 'port_nusantara', to: 'tanjung_station', baseHours: 96, fuelCost: 7, hazardLevel: 0.05 },
  { from: 'timara', to: 'celeva', baseHours: 24, fuelCost: 2, hazardLevel: 0.15 },

  // Suluna routes (pirate shipyard near Port Nusantara)
  { from: 'port_nusantara', to: 'suluna', baseHours: 12, fuelCost: 1, hazardLevel: 0.15 },
  { from: 'suluna', to: 'timara', baseHours: 24, fuelCost: 2, hazardLevel: 0.2 },

  // Ashtari Cloud / Maelstrom routes (within Nusantara)
  { from: 'javon', to: 'maelstrom_station', baseHours: 36, fuelCost: 3, hazardLevel: 0.25 },
  { from: 'maelstrom_station', to: 'corsair_haven', baseHours: 24, fuelCost: 3, hazardLevel: 0.4 },

  // Inter-system routes (spike drill jumps)
  { from: 'port_nusantara', to: 'haridasva', baseHours: 168, fuelCost: 12, hazardLevel: 0.2 },
  { from: 'port_nusantara', to: 'zushan', baseHours: 168, fuelCost: 12, hazardLevel: 0.15 },
  { from: 'port_nusantara', to: 'bharat', baseHours: 192, fuelCost: 14, hazardLevel: 0.15 },

  // Arcadia intra-system
  { from: 'haridasva', to: 'plantagenia', baseHours: 48, fuelCost: 4, hazardLevel: 0.1 },
  { from: 'haridasva', to: 'qingqiu', baseHours: 36, fuelCost: 3, hazardLevel: 0.1 },
  { from: 'haridasva', to: 'fireland', baseHours: 72, fuelCost: 6, hazardLevel: 0.25 },
  { from: 'qingqiu', to: 'fireland', baseHours: 48, fuelCost: 4, hazardLevel: 0.2 },

  // Zhourao intra-system
  { from: 'zushan', to: 'mianjin', baseHours: 36, fuelCost: 3, hazardLevel: 0.1 },
  { from: 'zushan', to: 'yaluo', baseHours: 48, fuelCost: 4, hazardLevel: 0.1 },
  { from: 'mianjin', to: 'yaluo', baseHours: 24, fuelCost: 2, hazardLevel: 0.1 },
];

export const DEFAULT_FACTIONS: Faction[] = [
  // Trading Companies
  { id: 'golden_triangle_company', name: 'Golden Triangle Trading Company', description: 'Caliphate-chartered monopoly', type: 'trading_company', headquarters: 'port_nusantara', tradeModifier: 0.95, relationships: {} },
  { id: 'counters_guild', name: 'Counters Guild', description: 'Banking network', type: 'trading_company', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'highbeam_multistellar', name: 'Highbeam Multistellar', description: 'Shipyard operators', type: 'trading_company', headquarters: 'lazuna', tradeModifier: 0.9, relationships: {} },
  { id: 'twelve_finger_guilds', name: '12 Finger Guilds', description: 'Mining cartel', type: 'trading_company', headquarters: 'serambi', tradeModifier: 1.1, relationships: {} },
  { id: 'house_of_vital_artifice', name: 'House of Vital Artifice', description: 'Biotech corporation creating batchkin clones', type: 'trading_company', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'hylix_ventross', name: 'Hylix-Ventross Systems', description: 'Tech corporation', type: 'trading_company', headquarters: undefined, tradeModifier: 0.95, relationships: {} },
  { id: 'waterbarons', name: 'Waterbarons', description: 'Resource cartel controlling Arcadia water', type: 'trading_company', headquarters: 'haridasva', tradeModifier: 1.15, relationships: {} },

  // Great Powers
  { id: 'caliphate', name: 'Al-Dahabian Caliphate', description: 'Great power', type: 'great_power', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'dual_monarchy', name: 'Anglois Dual Monarchy', description: 'Naval power', type: 'great_power', headquarters: undefined, tradeModifier: 1.05, relationships: {} },
  { id: 'cathay', name: 'Cathayan Empire', description: 'Mercenary companies', type: 'great_power', headquarters: undefined, tradeModifier: 0.95, relationships: {} },
  { id: 'ispanian', name: 'Ispanian Federacion', description: 'Cybernetics emphasis', type: 'great_power', headquarters: undefined, tradeModifier: 1.1, relationships: {} },

  // Criminal Syndicates
  { id: 'haridasva_cartel', name: 'Haridasva Cartel', description: 'Drug cartel', type: 'criminal', headquarters: 'haridasva', tradeModifier: 0.8, relationships: {} },
  { id: 'ashen_knives', name: 'Ashen Knives', description: 'Vice syndicate', type: 'criminal', headquarters: 'javon', tradeModifier: 0.85, relationships: {} },
  { id: 'union_triad', name: 'Union Triad', description: 'Triad trafficking', type: 'criminal', headquarters: undefined, tradeModifier: 0.85, relationships: {} },
  { id: 'maelstrom_corsairs', name: 'Maelstrom Corsairs', description: 'Pirate fleet', type: 'criminal', headquarters: 'corsair_haven', tradeModifier: 0.75, relationships: {} },
  { id: 'cobalt_syndicate', name: 'Cobalt Syndicate', description: 'Labor union', type: 'criminal', headquarters: 'maelstrom_station', tradeModifier: 0.9, relationships: {} },
  { id: 'sun_eaters', name: 'Sun Eaters', description: 'Excommunicated space marines', type: 'pirate', headquarters: undefined, tradeModifier: 0.7, relationships: {} },
  { id: 'beshtala_chanko', name: 'Beshtala Chanko Society', description: 'Satellite pirates and hackers', type: 'criminal', headquarters: undefined, tradeModifier: 0.85, relationships: {} },
  { id: 'syndicalists', name: 'Syndicalists', description: 'Labor movement on Arcadia', type: 'local', headquarters: undefined, tradeModifier: 0.95, relationships: {} },

  // Military
  { id: 'fifth_legion', name: '5th Legion', description: 'Law enforcement', type: 'military', headquarters: 'tanjung_station', tradeModifier: 1.15, relationships: {} },
  { id: 'isotropa_max_secure', name: 'Isotropa Max Secure', description: 'Corrupt private prison', type: 'military', headquarters: undefined, tradeModifier: 1.0, relationships: {} },

  // Religious/Mystical
  { id: 'mortuary_cult', name: 'Mortuary Cult (Thanatists)', description: 'Death cult preserving the dead', type: 'religious', headquarters: 'celeva', tradeModifier: 1.1, relationships: {} },
  { id: 'acolytes_brashkadesh', name: 'Acolytes of Brashkadesh', description: 'AI worshippers', type: 'religious', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'night_speakers', name: 'Night Speakers', description: 'Psychic cult', type: 'religious', headquarters: 'celeva', tradeModifier: 1.05, relationships: {} },
  { id: 'ashtari_cult', name: 'Ashtari Cult', description: 'Precursor worshippers', type: 'religious', headquarters: 'corsair_haven', tradeModifier: 1.0, relationships: {} },
  { id: 'cult_of_emerald_heart', name: 'Cult of the Emerald Heart', description: 'Heretical healers', type: 'religious', headquarters: undefined, tradeModifier: 1.0, relationships: {} },

  // Indigenous
  { id: 'sai_peoples', name: 'Sai Peoples', description: 'Indigenous Arcadia tribes', type: 'local', headquarters: undefined, tradeModifier: 0.9, relationships: {} },
  { id: 'mindaran_clans', name: 'Mindaran Clans', description: 'Warrior clan network', type: 'local', headquarters: undefined, tradeModifier: 1.0, relationships: {} },

  // Secret Societies & Mysterious
  { id: 'terminus', name: 'Terminus', description: 'Seeks to reactivate Jump Gate', type: 'local', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'circle_of_flame', name: 'Circle of Flame', description: 'Secret society', type: 'local', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
  { id: 'ghosts', name: 'Ghosts', description: 'Half-phased beings', type: 'local', headquarters: undefined, tradeModifier: 1.0, relationships: {} },
];

export const DEFAULT_SHIP_CLASSES: ShipClass[] = [
  { id: 'shuttle', name: 'Shuttle', description: 'Basic transport', cargoCapacity: 10, fuelCapacity: 5, crewMin: 1, crewMax: 2, hullPoints: 10, speed: 0.8, basePrice: 5000, maintenanceCost: 10, upgradeSlots: 2 },
  { id: 'courier', name: 'Courier', description: 'Fast light ship', cargoCapacity: 5, fuelCapacity: 8, crewMin: 1, crewMax: 2, hullPoints: 8, speed: 1.3, basePrice: 8000, maintenanceCost: 15, upgradeSlots: 2 },
  { id: 'worn_merchant', name: 'Worn Free Merchant', description: 'Old but serviceable', cargoCapacity: 40, fuelCapacity: 10, crewMin: 2, crewMax: 6, hullPoints: 15, speed: 1.0, basePrice: 12000, maintenanceCost: 25, upgradeSlots: 3 },
  { id: 'free_merchant', name: 'Free Merchant', description: 'Standard trader', cargoCapacity: 50, fuelCapacity: 15, crewMin: 2, crewMax: 8, hullPoints: 25, speed: 1.0, basePrice: 50000, maintenanceCost: 40, upgradeSlots: 4 },
  { id: 'bulk_freighter', name: 'Bulk Freighter', description: 'Maximum cargo', cargoCapacity: 100, fuelCapacity: 20, crewMin: 3, crewMax: 10, hullPoints: 30, speed: 0.7, basePrice: 80000, maintenanceCost: 60, upgradeSlots: 5 },
];

export const DEFAULT_UPGRADES: ShipUpgrade[] = [
  // ============================================================================
  // BASIC UPGRADES (No faction requirement) - 1,500-3,500 CGC
  // ============================================================================
  {
    id: 'cargo_expansion_basic',
    name: 'Cargo Hold Expansion',
    description: 'Modular cargo containers that increase hold capacity.',
    category: 'cargo',
    basePrice: 2000,
    slotCost: 1,
    maxStack: 3,
    maintenanceIncrease: 2,
    effects: [{ type: 'cargo_capacity', value: 10, stackDecrement: 2 }],  // +10, +8, +6
  },
  {
    id: 'fuel_tank_basic',
    name: 'Auxiliary Fuel Tank',
    description: 'External fuel bladders for extended range.',
    category: 'fuel',
    basePrice: 1500,
    slotCost: 1,
    maxStack: 2,
    maintenanceIncrease: 1,
    effects: [{ type: 'fuel_capacity', value: 5, stackDecrement: 1 }],  // +5, +4
  },
  {
    id: 'hull_plating_basic',
    name: 'Hull Plating',
    description: 'Reinforced armor panels for increased durability.',
    category: 'hull',
    basePrice: 2500,
    slotCost: 1,
    maxStack: 2,
    maintenanceIncrease: 3,
    effects: [{ type: 'hull_points', value: 5, stackDecrement: 1 }],  // +5, +4
  },
  {
    id: 'fuel_optimizer_basic',
    name: 'Fuel Optimizer',
    description: 'Drive system tuning that reduces fuel consumption.',
    category: 'engine',
    basePrice: 3500,
    slotCost: 1,
    maxStack: 1,
    maintenanceIncrease: 2,
    effects: [{ type: 'fuel_efficiency', value: 10 }],  // -10% fuel use
  },

  // ============================================================================
  // ADVANCED UPGRADES (25+ faction rep) - 3,000-5,000 CGC
  // ============================================================================
  {
    id: 'cargo_bay_advanced',
    name: 'Modular Cargo Bay',
    description: 'Large pressurized cargo module with climate control.',
    category: 'cargo',
    basePrice: 4500,
    slotCost: 2,
    maxStack: 1,
    maintenanceIncrease: 5,
    effects: [{ type: 'cargo_capacity', value: 20 }],
    factionRequirement: { factionId: 'highbeam_multistellar', minReputation: 25 },
  },
  {
    id: 'speed_governor_advanced',
    name: 'Speed Governor',
    description: 'Drive computer override that pushes engine limits.',
    category: 'engine',
    basePrice: 4000,
    slotCost: 1,
    maxStack: 1,
    maintenanceIncrease: 4,
    effects: [{ type: 'speed_modifier', value: 0.1 }],  // +0.1 speed
    factionRequirement: { factionId: 'highbeam_multistellar', minReputation: 25 },
  },
  {
    id: 'efficient_drive_advanced',
    name: 'Efficient Drive',
    description: 'High-efficiency fuel injection system.',
    category: 'engine',
    basePrice: 3500,
    slotCost: 1,
    maxStack: 1,
    maintenanceIncrease: 3,
    effects: [{ type: 'fuel_efficiency', value: 15 }],  // -15% fuel use
    factionRequirement: { factionId: 'golden_triangle_company', minReputation: 25 },
  },
  {
    id: 'reinforced_hull_advanced',
    name: 'Reinforced Hull',
    description: 'Military-grade structural reinforcement.',
    category: 'hull',
    basePrice: 5000,
    slotCost: 1,
    maxStack: 1,
    maintenanceIncrease: 5,
    effects: [{ type: 'hull_points', value: 10 }],
    factionRequirement: { factionId: 'fifth_legion', minReputation: 25 },
  },

  // ============================================================================
  // ELITE UPGRADES (50+ faction rep) - 6,000-10,000 CGC
  // ============================================================================
  {
    id: 'cargo_compression_elite',
    name: 'Pretech Cargo Compression',
    description: 'Mandate-era spatial compression technology. Impossible to replicate.',
    category: 'cargo',
    basePrice: 10000,
    slotCost: 2,
    maxStack: 1,
    maintenanceIncrease: 8,
    effects: [{ type: 'cargo_capacity', value: 25 }],
    factionRequirement: { factionId: 'mortuary_cult', minReputation: 50 },
  },
  {
    id: 'spike_drive_elite',
    name: 'Spike Drive Tuning',
    description: 'Expert metadimensional harmonics calibration.',
    category: 'engine',
    basePrice: 8000,
    slotCost: 1,
    maxStack: 1,
    maintenanceIncrease: 6,
    effects: [{ type: 'speed_modifier', value: 0.2 }],  // +0.2 speed
    factionRequirement: { factionId: 'highbeam_multistellar', minReputation: 50 },
  },
  {
    id: 'pirate_mods_elite',
    name: 'Pirate Modifications',
    description: 'Corsair-style ship mods: overclocked drives and scrap armor.',
    category: 'utility',
    basePrice: 6000,
    slotCost: 2,
    maxStack: 1,
    maintenanceIncrease: 8,
    effects: [
      { type: 'speed_modifier', value: 0.15 },  // +0.15 speed
      { type: 'hull_points', value: 5 },  // +5 hull
    ],
    factionRequirement: { factionId: 'maelstrom_corsairs', minReputation: 50 },
  },
];

export const DEFAULT_STARTING_REPUTATION: FactionReputation[] = [
  // Trading Companies
  { factionId: 'golden_triangle_company', reputation: 0, lastInteraction: 0 },
  { factionId: 'counters_guild', reputation: 0, lastInteraction: 0 },
  { factionId: 'highbeam_multistellar', reputation: 0, lastInteraction: 0 },
  { factionId: 'twelve_finger_guilds', reputation: 0, lastInteraction: 0 },
  { factionId: 'house_of_vital_artifice', reputation: 0, lastInteraction: 0 },
  { factionId: 'hylix_ventross', reputation: 0, lastInteraction: 0 },
  { factionId: 'waterbarons', reputation: 0, lastInteraction: 0 },
  // Great Powers
  { factionId: 'caliphate', reputation: 0, lastInteraction: 0 },
  { factionId: 'dual_monarchy', reputation: 0, lastInteraction: 0 },
  { factionId: 'cathay', reputation: 0, lastInteraction: 0 },
  { factionId: 'ispanian', reputation: 0, lastInteraction: 0 },
  // Criminal Syndicates
  { factionId: 'haridasva_cartel', reputation: 0, lastInteraction: 0 },
  { factionId: 'ashen_knives', reputation: 0, lastInteraction: 0 },
  { factionId: 'union_triad', reputation: 0, lastInteraction: 0 },
  { factionId: 'maelstrom_corsairs', reputation: -20, lastInteraction: 0 },
  { factionId: 'cobalt_syndicate', reputation: 0, lastInteraction: 0 },
  { factionId: 'sun_eaters', reputation: -30, lastInteraction: 0 },
  { factionId: 'beshtala_chanko', reputation: -10, lastInteraction: 0 },
  { factionId: 'syndicalists', reputation: 0, lastInteraction: 0 },
  // Military
  { factionId: 'fifth_legion', reputation: 10, lastInteraction: 0 },
  { factionId: 'isotropa_max_secure', reputation: 0, lastInteraction: 0 },
  // Religious/Mystical
  { factionId: 'mortuary_cult', reputation: 0, lastInteraction: 0 },
  { factionId: 'acolytes_brashkadesh', reputation: 0, lastInteraction: 0 },
  { factionId: 'night_speakers', reputation: -10, lastInteraction: 0 },
  { factionId: 'ashtari_cult', reputation: 0, lastInteraction: 0 },
  { factionId: 'cult_of_emerald_heart', reputation: 0, lastInteraction: 0 },
  // Indigenous
  { factionId: 'sai_peoples', reputation: 0, lastInteraction: 0 },
  { factionId: 'mindaran_clans', reputation: 0, lastInteraction: 0 },
  // Secret Societies & Mysterious
  { factionId: 'terminus', reputation: -20, lastInteraction: 0 },
  { factionId: 'circle_of_flame', reputation: 0, lastInteraction: 0 },
  { factionId: 'ghosts', reputation: -30, lastInteraction: 0 },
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

// ============================================================================
// HEADQUARTERS COSTS
// ============================================================================

/** Cost to establish/upgrade HQ at each level */
export const HQ_COSTS: Record<HQLevel, number> = {
  office: 5000,
  warehouse: 15000,
  trade_hub: 40000,
  regional_hq: 100000,
};

/** HQ level upgrade progression */
export const HQ_UPGRADE_PATH: HQLevel[] = ['office', 'warehouse', 'trade_hub', 'regional_hq'];

/** Benefits per HQ level */
export const HQ_BENEFITS: Record<HQLevel, {
  dockingDiscount: number;     // Percentage discount at HQ location
  cargoStorage: number;        // Cargo storage capacity
  sellPriceBonus: number;      // Percentage bonus on sell prices at HQ
  passiveIncomePerDay: number; // Daily passive income
}> = {
  office: {
    dockingDiscount: 0.10,    // 10% docking fee discount
    cargoStorage: 0,
    sellPriceBonus: 0,
    passiveIncomePerDay: 0,
  },
  warehouse: {
    dockingDiscount: 0.15,    // 15% docking fee discount
    cargoStorage: 100,
    sellPriceBonus: 0,
    passiveIncomePerDay: 0,
  },
  trade_hub: {
    dockingDiscount: 0.20,    // 20% docking fee discount
    cargoStorage: 200,
    sellPriceBonus: 0.05,     // +5% sell prices at HQ
    passiveIncomePerDay: 0,
  },
  regional_hq: {
    dockingDiscount: 0.25,    // 25% docking fee discount
    cargoStorage: 500,
    sellPriceBonus: 0.10,     // +10% sell prices at HQ
    passiveIncomePerDay: 100, // 100 CGC/day passive income
  },
};

// ============================================================================
// FLEET ECONOMICS
// ============================================================================

/** Captain takes this percentage of route profits */
export const CAPTAIN_PROFIT_CUT = 0.20;  // 20%

/** Ship resale value as percentage of purchase price */
export const SHIP_RESALE_PERCENTAGE = 0.50;  // 50%

// ============================================================================
// CREDIT SYSTEM
// ============================================================================

/** Starting credit score for new players (Fair tier) */
export const STARTING_CREDIT_SCORE = 650;

/** Credit tier thresholds (FICO-like 300-850 scale) */
export const CREDIT_TIERS: Record<CreditTier, { min: number; max: number }> = {
  excellent: { min: 750, max: 850 },
  good: { min: 700, max: 749 },
  fair: { min: 650, max: 699 },
  poor: { min: 550, max: 649 },
  very_poor: { min: 300, max: 549 },
};

/** Score impacts for credit events */
export const CREDIT_SCORE_IMPACTS: Record<CreditEventType, number> = {
  payment_on_time: 5,
  payment_late: -10,
  payment_missed: -25,
  default: -100,
  payoff: 15,
  bankruptcy: -200,
  inquiry: -3,
};

/** Score calculation weights (FICO-like) */
export const CREDIT_SCORE_WEIGHTS = {
  paymentHistory: 0.35,
  creditUtilization: 0.30,
  creditAge: 0.15,
  creditMix: 0.10,
  newCredit: 0.10,
};

// ============================================================================
// LENDERS
// ============================================================================

/** Default lenders available in the game */
export const DEFAULT_LENDERS: Lender[] = [
  {
    id: 'counters_guild',
    name: 'Counters Guild',
    type: 'bank',
    floorRate: 0.04,
    maxLoanToValue: 0.85,
    collectionMethod: 'legal',
    products: [
      {
        id: 'credit_builder',
        name: 'Credit Builder',
        type: 'credit_builder',
        minAmount: 1000,
        maxAmount: 2000,
        baseRate: 0.08,
        termDays: { min: 30, max: 60 },
        requirements: {
          minCreditScore: 0,
          maxCreditScore: 680,
          minAccountAge: 0,
          maxExistingDebt: 0,
        },
        collateralRequired: false,
        earlyPaymentPenalty: 0,
      },
      {
        id: 'personal_loan',
        name: 'Personal Loan',
        type: 'personal',
        minAmount: 2000,
        maxAmount: 10000,
        baseRate: 0.08,
        termDays: { min: 30, max: 90 },
        requirements: {
          minCreditScore: 680,
          minAccountAge: 14,
        },
        collateralRequired: false,
        earlyPaymentPenalty: 0.02,
      },
      {
        id: 'ship_mortgage',
        name: 'Ship Mortgage',
        type: 'ship_mortgage',
        minAmount: 5000,
        maxAmount: 100000,
        baseRate: 0.06,
        termDays: { min: 60, max: 180 },
        requirements: {
          minCreditScore: 700,
          minAccountAge: 30,
        },
        collateralRequired: true,
        earlyPaymentPenalty: 0.03,
      },
    ],
  },
];

/** Interest rate adjustments by credit tier */
export const CREDIT_TIER_RATE_ADJUSTMENTS: Record<CreditTier, number> = {
  excellent: 0,
  good: 0,
  fair: 0.02,
  poor: 0.05,
  very_poor: 0.10,
};
