/**
 * Free Trader - Core Type Definitions
 *
 * All game state and command types. The core simulation has no I/O dependencies.
 */

// ============================================================================
// TIME & SIMULATION
// ============================================================================

/** Game time in hours since epoch (year 3200, start of game) */
export type GameTime = number;

/** Simulation speed: 0=paused, 1=normal, 2=fast, 3=fastest */
export type GameSpeed = 0 | 1 | 2 | 3;

/** Seed for deterministic random number generation */
export type RandomSeed = number;

// ============================================================================
// CURRENCY & ECONOMY
// ============================================================================

/** Currency codes used in the Golden Triangle */
export type CurrencyCode =
  | 'CGC'   // Counters Guild Credit (baseline)
  | 'ND'    // Nusantaran Dinar
  | 'DM'    // Dual Monarchy Mark
  | 'CY'    // Cathay Yuan
  | 'CR'    // Caliphate Riyal
  | 'IP';   // Ispanian Peso

/** Exchange rates relative to CGC (1 CGC = baseline) */
export interface ExchangeRates {
  CGC: 1;
  ND: number;   // 1 ND = 1 CGC
  DM: number;   // 1 DM = 10 CGC (high value)
  CY: number;   // 1 CY = 5 CGC
  CR: number;   // 1 CR = 2 CGC
  IP: number;   // 2 IP = 1 CGC (low value)
}

/** Money amount with currency */
export interface Money {
  amount: number;
  currency: CurrencyCode;
}

/** Commodity types tradeable in the sector */
export type CommodityId = string;

export interface Commodity {
  id: CommodityId;
  name: string;
  description: string;
  basePrice: number;        // Base price in CGC
  volumePerUnit: number;    // Cargo space per unit
  illegal: boolean;         // Requires smuggling
  category: CommodityCategory;
}

export type CommodityCategory =
  | 'food'
  | 'minerals'
  | 'manufactured'
  | 'luxury'
  | 'fuel'
  | 'tech'
  | 'contraband';

// ============================================================================
// LOCATIONS & GALAXY
// ============================================================================

export type LocationId = string;
export type SystemId = string;

export interface StarSystem {
  id: SystemId;
  name: string;
  description: string;
  locations: LocationId[];
}

export interface Location {
  id: LocationId;
  systemId: SystemId;
  name: string;
  description: string;
  type: LocationType;
  population: number;         // Relative scale 1-10
  techLevel: number;          // 1-5 (postech to pretech)
  lawLevel: number;           // 1-5 (lawless to strict)
  dockingFee: number;         // CGC per day
  fuelAvailable: boolean;
  repairAvailable: boolean;
  marketModifiers: MarketModifiers;
  dominantFaction?: FactionId;
  coordinates: { x: number; y: number }; // For display
}

export type LocationType =
  | 'planet'
  | 'moon'
  | 'station'
  | 'asteroid'
  | 'planetoid'
  | 'settlement'
  | 'gas_giant';

/** Price modifiers for this location */
export interface MarketModifiers {
  /** Commodities produced here (lower prices) */
  exports: CommodityId[];
  /** Commodities in demand here (higher prices) */
  imports: CommodityId[];
  /** Price variance multiplier (0.8 = stable, 1.2 = volatile) */
  volatility: number;
}

/** Travel route between locations */
export interface TravelRoute {
  from: LocationId;
  to: LocationId;
  baseHours: number;          // Travel time in hours
  fuelCost: number;           // Fuel units consumed
  hazardLevel: number;        // 0-1, chance of encounter
}

// ============================================================================
// SHIP UPGRADES
// ============================================================================

export type UpgradeId = string;

export type UpgradeCategory =
  | 'cargo'
  | 'fuel'
  | 'hull'
  | 'engine'
  | 'utility';

export type UpgradeEffectType =
  | 'cargo_capacity'      // +N cargo units
  | 'fuel_capacity'       // +N fuel units
  | 'fuel_efficiency'     // -N% fuel consumption
  | 'hull_points'         // +N hull points
  | 'speed_modifier';     // +N speed (additive to ship speed)

export interface UpgradeEffect {
  type: UpgradeEffectType;
  value: number;
  stackDecrement?: number;  // Diminishing returns: value reduced by this per stack
}

export interface ShipUpgrade {
  id: UpgradeId;
  name: string;
  description: string;
  category: UpgradeCategory;
  basePrice: number;
  slotCost: number;
  maxStack: number;
  maintenanceIncrease: number;  // Additional daily maintenance cost
  effects: UpgradeEffect[];
  factionRequirement?: {
    factionId: FactionId;
    minReputation: number;
  };
}

export interface InstalledUpgrade {
  upgradeId: UpgradeId;
  installedAt: GameTime;
  stackNumber: number;  // Which stack this is (1, 2, 3...)
}

export interface StoredUpgrade {
  upgradeId: UpgradeId;
  storedAt: GameTime;
}

// ============================================================================
// SHIPS & CREW
// ============================================================================

export type ShipId = string;
export type CrewId = string;

export interface ShipClass {
  id: string;
  name: string;
  description: string;
  cargoCapacity: number;      // Cargo units
  fuelCapacity: number;       // Fuel units
  crewMin: number;            // Minimum crew to operate
  crewMax: number;            // Maximum crew capacity
  hullPoints: number;         // Damage capacity
  speed: number;              // Travel time multiplier (1.0 = normal)
  basePrice: number;          // Purchase price in CGC
  maintenanceCost: number;    // CGC per day
  upgradeSlots: number;       // Number of upgrade slots available
}

export interface Ship {
  id: ShipId;
  name: string;
  classId: string;
  ownerId: string;            // Player or NPC

  // Current state
  hull: number;               // Current hull points
  fuel: number;               // Current fuel
  cargo: CargoHold;
  crew: CrewId[];
  upgrades: InstalledUpgrade[];  // Installed ship upgrades

  // Location
  locationId: LocationId | null;  // null if in transit
  docked: boolean;

  // Travel
  travelRoute?: ActiveTravel;
}

export interface CargoHold {
  capacity: number;
  used: number;
  items: CargoItem[];
}

export interface CargoItem {
  commodityId: CommodityId;
  quantity: number;
  purchasePrice: number;      // What we paid per unit
  purchaseLocation: LocationId;
}

export interface ActiveTravel {
  from: LocationId;
  to: LocationId;
  departedAt: GameTime;
  arrivesAt: GameTime;
}

// ============================================================================
// FLEET SHIPS
// ============================================================================

export type FleetShipStatus = 'idle' | 'trading' | 'traveling' | 'damaged' | 'destroyed';

export interface FleetShip extends Ship {
  /** Captain assigned to this fleet ship (required to operate) */
  captainId: CrewId | null;

  /** Current fleet status */
  fleetStatus: FleetShipStatus;

  /** Lifetime earnings for this ship */
  profitToDate: number;

  /** Credits earned since last HQ deposit */
  profitSinceLastDeposit: number;

  /** When ship last deposited profits at HQ */
  lastDepositAt: GameTime;

  /** Trade route this ship is running (if any) */
  assignedRouteId?: string;
}

export interface CrewMember {
  id: CrewId;
  name: string;
  role: CrewRole;
  skill: number;              // 1-5
  loyalty: number;            // 0-100
  wage: number;               // CGC per day
  hiredAt: GameTime;

  /** For fleet: which ship this captain is assigned to */
  assignedShipId?: ShipId;
}

export type CrewRole =
  | 'captain'
  | 'pilot'
  | 'engineer'
  | 'gunner'
  | 'medic'
  | 'cargo_master'
  | 'general';

// ============================================================================
// FACTIONS
// ============================================================================

export type FactionId = string;

export interface Faction {
  id: FactionId;
  name: string;
  description: string;
  type: FactionType;
  headquarters?: LocationId;

  /** Price modifier when trading in their territory */
  tradeModifier: number;      // 0.9 = 10% discount, 1.1 = 10% markup

  /** Relationship with other factions (-100 to 100) */
  relationships: Record<FactionId, number>;
}

export type FactionType =
  | 'great_power'
  | 'trading_company'
  | 'criminal'
  | 'pirate'
  | 'military'
  | 'religious'
  | 'mercenary'
  | 'local';

/** Player's standing with a faction */
export interface FactionReputation {
  factionId: FactionId;
  reputation: number;         // -100 (hostile) to 100 (allied)
  lastInteraction: GameTime;
}

// ============================================================================
// HEADQUARTERS
// ============================================================================

export type HQLevel = 'office' | 'warehouse' | 'trade_hub' | 'regional_hq';

export interface Headquarters {
  locationId: LocationId;
  level: HQLevel;
  establishedAt: GameTime;
  storedCargo: CargoItem[];   // For warehouse+ levels
  pendingDeposits: number;    // Credits waiting from fleet
}

// ============================================================================
// PLAYER & COMPANY
// ============================================================================

export interface PlayerCompany {
  name: string;
  credits: number;            // CGC balance
  ships: ShipId[];
  crew: CrewMember[];
  reputation: FactionReputation[];
  storedUpgrades: StoredUpgrade[];  // Removed upgrades in storage

  /** Headquarters for fleet operations */
  headquarters?: Headquarters;

  /** Currently controlled ship (for fleet switching) */
  activeShipId?: ShipId;

  /** If bankrupt, player works as crew */
  employedAs?: {
    shipId: ShipId;
    role: CrewRole;
    wage: number;
    employer: string;         // NPC company name
  };

  /** Finance state (credit, loans) */
  finance?: FinanceState;

  /** Statistics */
  stats: PlayerStats;
}

export interface PlayerStats {
  totalProfits: number;
  totalLosses: number;
  tradesCompleted: number;
  distanceTraveled: number;   // In hours
  crewHired: number;
  crewFired: number;
  shipsBought: number;
  shipsSold: number;
  timesGoneBankrupt: number;
}

// ============================================================================
// CREDIT & FINANCE
// ============================================================================

/** Credit tier based on FICO-like 300-850 scale */
export type CreditTier = 'excellent' | 'good' | 'fair' | 'poor' | 'very_poor';

/** Types of credit events that affect score */
export type CreditEventType =
  | 'payment_on_time'
  | 'payment_late'
  | 'payment_missed'
  | 'default'
  | 'payoff'
  | 'bankruptcy'
  | 'inquiry';

/** A credit event that affects the player's credit score */
export interface CreditEvent {
  time: GameTime;
  type: CreditEventType;
  amount: number;
  lenderId: string;
  loanId?: string;
}

/** A credit inquiry from applying for a loan */
export interface CreditInquiry {
  time: GameTime;
  lenderId: string;
  approved: boolean;
}

/** Record of a bankruptcy */
export interface BankruptcyRecord {
  time: GameTime;
  totalDebt: number;
  dischargedAt?: GameTime;
}

/** Player's credit profile */
export interface CreditProfile {
  score: number;                      // 300-850
  tier: CreditTier;
  history: CreditEvent[];             // Last 100 events
  inquiries: CreditInquiry[];         // Last 20 inquiries
  bankruptcies: BankruptcyRecord[];
  oldestAccountDate: GameTime | null;
  lastUpdated: GameTime;
}

/** Breakdown of credit score factors */
export interface ScoreFactors {
  paymentHistory: number;     // 0-100, weighted 35%
  creditUtilization: number;  // 0-100, weighted 30%
  creditAge: number;          // 0-100, weighted 15%
  creditMix: number;          // 0-100, weighted 10%
  newCredit: number;          // 0-100, weighted 10%
}

// ============================================================================
// LENDING
// ============================================================================

/** Type of lender */
export type LenderType = 'bank' | 'faction' | 'trade_finance' | 'loan_shark';

/** Current status of a loan */
export type LoanStatus = 'active' | 'paid_off' | 'late' | 'delinquent' | 'default';

/** Type of loan product */
export type LoanType = 'credit_builder' | 'personal' | 'ship_mortgage' | 'cargo_line';

/** Requirements to qualify for a loan product */
export interface LoanRequirements {
  minCreditScore: number;
  maxCreditScore?: number;      // For products like credit builder
  minAccountAge: number;        // In days
  maxDebtToIncome?: number;     // Ratio
  maxExistingDebt?: number;     // Absolute amount
}

/** A loan product offered by a lender */
export interface LoanProduct {
  id: string;
  name: string;
  type: LoanType;
  minAmount: number;
  maxAmount: number;
  baseRate: number;             // Annual rate (0.08 = 8%)
  termDays: { min: number; max: number };
  requirements: LoanRequirements;
  collateralRequired: boolean;
  earlyPaymentPenalty: number;  // Percentage of remaining balance
}

/** A lender entity that offers loans */
export interface Lender {
  id: string;
  name: string;
  type: LenderType;
  factionId?: FactionId;
  products: LoanProduct[];
  collectionMethod: 'legal' | 'aggressive' | 'violent';
  floorRate: number;            // Minimum interest rate
  maxLoanToValue: number;       // For collateralized loans
}

/** Record of a loan payment */
export interface PaymentRecord {
  time: GameTime;
  amount: number;
  principal: number;            // Amount applied to principal
  interest: number;             // Amount applied to interest
  late: boolean;
}

/** An active loan account */
export interface LoanAccount {
  id: string;
  lenderId: string;
  productId: string;
  principal: number;
  rate: number;                 // Annual interest rate
  termDays: number;
  weeklyPayment: number;
  balance: number;
  status: LoanStatus;
  startDate: GameTime;
  nextPaymentDue: GameTime;
  collateral?: { type: 'ship' | 'cargo'; id: string; value: number };
  payments: PaymentRecord[];
  daysLate: number;
}

/** Application for a new loan */
export interface LoanApplication {
  lenderId: string;
  productId: string;
  amount: number;
  termDays: number;
  collateralId?: string;
}

/** Decision on a loan application */
export interface LoanDecision {
  approved: boolean;
  reason?: string;
  rate?: number;
  weeklyPayment?: number;
  totalInterest?: number;
}

/** Result of a loan payment */
export interface PaymentResult {
  success: boolean;
  amountPaid: number;
  principalPaid: number;
  interestPaid: number;
  shortfall?: number;
  remainingBalance: number;
}

/** Player's complete finance state */
export interface FinanceState {
  credit: CreditProfile;
  loans: Record<string, LoanAccount>;
  totalDebt: number;
  weeklyPayments: number;
  creditUtilization: number;
}

// ============================================================================
// MARKETS
// ============================================================================

export interface MarketState {
  /** Current prices at each location */
  prices: Record<LocationId, Record<CommodityId, number>>;

  /** Supply levels affecting prices (0-1) */
  supply: Record<LocationId, Record<CommodityId, number>>;

  /** Demand levels affecting prices (0-1) */
  demand: Record<LocationId, Record<CommodityId, number>>;

  /** Last time prices were updated */
  lastUpdate: GameTime;
}

// ============================================================================
// EVENTS
// ============================================================================

export type EventId = string;

export interface GameEvent {
  id: EventId;
  type: EventType;
  title: string;
  description: string;
  triggeredAt: GameTime;
  expiresAt?: GameTime;

  /** Effects applied when event triggers */
  effects: EventEffect[];

  /** Choices player can make (if interactive) */
  choices?: EventChoice[];

  /** Set when event is resolved and moved to history */
  resolvedAt?: GameTime;
  chosenOptionId?: string;
}

export type EventType =
  | 'news'              // Sector news, no action needed
  | 'market'            // Price changes
  | 'encounter'         // During travel
  | 'faction'           // Faction-related
  | 'personal'          // Crew/ship related
  | 'opportunity';      // Time-limited offers

export interface EventEffect {
  type: EventEffectType;
  target: string;
  value: number | string;
}

export type EventEffectType =
  | 'price_change'
  | 'reputation_change'
  | 'credits_change'
  | 'cargo_damage'
  | 'hull_damage'
  | 'crew_morale';

export interface EventChoice {
  id: string;
  text: string;
  effects: EventEffect[];
  requirements?: ChoiceRequirement[];
}

export interface ChoiceRequirement {
  type: 'credits' | 'reputation' | 'cargo' | 'crew_skill';
  target: string;
  minimum: number;
}

// ============================================================================
// MISSIONS
// ============================================================================

export type MissionId = string;

export type MissionType =
  | 'cargo_delivery'      // Transport goods A→B
  | 'smuggling_run'       // Illegal goods, avoid detection
  | 'passenger_transport' // VIP to destination
  | 'courier'             // Data chip delivery
  | 'salvage';            // Retrieve cargo from location

export type MissionStatus =
  | 'available'
  | 'active'
  | 'completed'
  | 'failed'
  | 'abandoned';

export interface Mission {
  id: MissionId;
  type: MissionType;
  factionId: FactionId;
  title: string;
  description: string;

  /** Requirements */
  origin: LocationId;
  destination?: LocationId;
  cargo?: { commodityId: CommodityId; quantity: number };

  /** Time constraints */
  offeredAt: GameTime;
  deadline: GameTime;
  expiresFromBoardAt: GameTime;

  /** Rewards */
  reward: {
    credits: number;
    reputation: number;
    items?: CargoItem[];
  };

  /** State */
  status: MissionStatus;
  acceptedAt?: GameTime;
  completedAt?: GameTime;
}

export interface MissionState {
  /** Available missions by location */
  available: Record<LocationId, Mission[]>;
  /** Player's accepted missions */
  active: Mission[];
  /** Completed/failed mission history */
  completed: Mission[];
}

// ============================================================================
// NEWS SYSTEM
// ============================================================================

export type NewsId = string;

export type NewsType =
  | 'market'      // Price changes - shortages, surpluses
  | 'faction'     // Faction relationship shifts
  | 'discovery'   // New opportunities
  | 'conflict'    // Route hazards, blockades
  | 'political';  // Access changes, bans

export interface NewsHeadline {
  id: NewsId;
  type: NewsType;
  title: string;
  description: string;

  /** When the news was published */
  publishedAt: GameTime;

  /** When the news is no longer relevant */
  expiresAt: GameTime;

  /** Optional references to game entities */
  locationId?: LocationId;
  factionId?: FactionId;
  commodityId?: CommodityId;

  /** Effects this news has on the game */
  effects: NewsEffect[];
}

export interface NewsEffect {
  type: NewsEffectType;

  /** What entity is affected */
  target: string;

  /** Modifier value (e.g., price multiplier, hazard increase) */
  value: number;

  /** When this effect expires */
  expiresAt: GameTime;

  /** Optional: which route is affected (for route_hazard) */
  routeId?: string;
}

export type NewsEffectType =
  | 'price_modifier'    // Commodity price multiplier
  | 'route_hazard'      // Route hazard level change
  | 'faction_access'    // Access restrictions
  | 'demand_change';    // Demand level modifier

export interface NewsState {
  /** Recent headlines */
  headlines: NewsHeadline[];

  /** Currently active effects from news */
  activeEffects: NewsEffect[];

  /** Last time news was generated */
  lastGenerated: GameTime;
}

// ============================================================================
// TRADE ROUTES (for fleet automation)
// ============================================================================

export type TradeRouteId = string;

export interface TradeRouteStop {
  locationId: LocationId;
  action: 'buy' | 'sell' | 'both';
  commodities: CommodityId[];
}

export interface TradeRoute {
  id: TradeRouteId;
  name: string;
  stops: TradeRouteStop[];
  assignedShipId: ShipId | null;
}

// ============================================================================
// GAME LOG
// ============================================================================

export interface LogEntry {
  time: GameTime;
  type: LogEntryType;
  message: string;
  details?: Record<string, unknown>;
}

export type LogEntryType =
  | 'trade'
  | 'travel'
  | 'event'
  | 'crew'
  | 'finance'
  | 'system';

// ============================================================================
// GAME STATE
// ============================================================================

export interface GameState {
  /** Game metadata */
  version: string;
  seed: RandomSeed;
  createdAt: Date;

  /** Current simulation state */
  time: GameTime;
  speed: GameSpeed;
  paused: boolean;

  /** World */
  systems: Record<SystemId, StarSystem>;
  locations: Record<LocationId, Location>;
  routes: TravelRoute[];
  factions: Record<FactionId, Faction>;
  commodities: Record<CommodityId, Commodity>;
  shipClasses: Record<string, ShipClass>;
  upgrades: Record<UpgradeId, ShipUpgrade>;

  /** Economy */
  markets: MarketState;
  exchangeRates: ExchangeRates;
  lenders: Record<string, Lender>;

  /** NPCs */
  npcShips: Record<ShipId, Ship>;

  /** Player */
  player: PlayerCompany;
  playerShip: Ship | null;    // Active ship (null if working as crew)

  /** Fleet (player-owned ships besides active ship) */
  fleetShips: Record<ShipId, FleetShip>;
  tradeRoutes: Record<TradeRouteId, TradeRoute>;

  /** Events */
  activeEvents: GameEvent[];
  eventHistory: GameEvent[];

  /** Missions */
  missions: MissionState;

  /** News */
  news: NewsState;

  /** Log */
  log: LogEntry[];
}

// ============================================================================
// COMMANDS
// ============================================================================

/** All possible game commands */
export type Command =
  | { type: 'buy'; commodity: CommodityId; quantity: number }
  | { type: 'sell'; commodity: CommodityId; quantity: number }
  | { type: 'jettison'; commodity: CommodityId; quantity: number }
  | { type: 'travel'; destination: LocationId }
  | { type: 'dock' }
  | { type: 'undock' }
  | { type: 'refuel'; amount: number }
  | { type: 'repair' }
  | { type: 'hire'; role: CrewRole; name?: string }
  | { type: 'fire'; crewId: CrewId }
  | { type: 'rename_ship'; name: string }
  | { type: 'buy_ship'; classId: string; name: string }
  | { type: 'sell_ship'; shipId: ShipId }
  | { type: 'wait'; hours: number }
  | { type: 'set_speed'; speed: GameSpeed }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'respond_event'; eventId: EventId; choiceId: string }
  | { type: 'list_missions' }
  | { type: 'accept_mission'; missionId: MissionId }
  | { type: 'abandon_mission'; missionId: MissionId }
  | { type: 'complete_mission'; missionId: MissionId }
  | { type: 'mission_status' }
  | { type: 'news'; count?: number }
  | { type: 'list_upgrades' }
  | { type: 'install_upgrade'; upgradeId: UpgradeId }
  | { type: 'remove_upgrade'; upgradeId: UpgradeId }
  | { type: 'ship_upgrades' }
  // Headquarters commands (Phase 1)
  | { type: 'establish_hq' }
  | { type: 'upgrade_hq' }
  | { type: 'switch_ship'; shipId: ShipId }
  | { type: 'fleet_status' }
  | { type: 'collect_deposits' }
  // Fleet ship commands (Phase 2)
  | { type: 'buy_fleet_ship'; classId: string; name: string }
  | { type: 'sell_fleet_ship'; shipId: ShipId }
  | { type: 'assign_captain'; crewId: CrewId; shipId: ShipId }
  | { type: 'unassign_captain'; shipId: ShipId }
  // Trade route commands (Phase 3)
  | { type: 'create_route'; name: string }
  | { type: 'add_stop'; routeId: TradeRouteId; locationId: LocationId; action: 'buy' | 'sell' | 'both'; commodities: CommodityId[] }
  | { type: 'assign_route'; routeId: TradeRouteId; shipId: ShipId }
  | { type: 'clear_route'; shipId: ShipId }
  | { type: 'list_routes' }
  | { type: 'route_status'; routeId: TradeRouteId }
  // Finance commands
  | { type: 'credit_report' }
  | { type: 'list_lenders' }
  | { type: 'list_loans' }
  | { type: 'apply_loan'; lenderId: string; productId: string; amount: number; termDays: number; collateralId?: string }
  | { type: 'pay_loan'; loanId: string; amount?: number }
  | { type: 'payoff_loan'; loanId: string }
  // Save/Load
  | { type: 'save'; slot: string }
  | { type: 'load'; slot: string }
  | { type: 'new_game'; seed?: RandomSeed };

/** Result of executing a command */
export interface CommandResult {
  success: boolean;
  message: string;
  error?: string;

  /** Log entries generated by this command */
  logs?: LogEntry[];

  /** Events triggered by this command */
  events?: GameEvent[];
}

// ============================================================================
// QUERIES (for API/CLI)
// ============================================================================

export type QueryPath =
  | 'state'
  | 'player'
  | 'player.credits'
  | 'player.ships'
  | 'player.crew'
  | 'player.reputation'
  | 'ship'
  | 'ship.cargo'
  | 'ship.fuel'
  | 'location'
  | 'market'
  | `market.${LocationId}`
  | 'factions'
  | 'events'
  | 'log'
  | 'time'
  | 'routes';
