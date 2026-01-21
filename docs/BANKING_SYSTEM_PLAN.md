# Banking & Finance System - Design Plan

## Vision

Transform Free Trader's economy from simple cash transactions into a realistic financial ecosystem where **banks are rational profit-maximizers**, players can leverage debt strategically, and financial mistakes have consequences without hard game-overs.

**Design Goals:**
1. **Min-max depth** - Clever players can optimize credit, arbitrage rates, time loans
2. **Realistic incentives** - Banks price risk accurately, not arbitrary game-y rates
3. **Learning curve** - Simple loans early, complex instruments later
4. **Soft failure** - Bankruptcy is setback, not game over
5. **Emergent gameplay** - Finance interacts with factions, reputation, trading

---

## Part 1: Credit Score System

### Credit Score (0-850 scale, like FICO)

```typescript
interface CreditProfile {
  score: number;                    // 300-850
  history: CreditEvent[];           // Payment history
  accounts: LoanAccount[];          // Active loans
  inquiries: CreditInquiry[];       // Recent applications
  bankruptcies: number;             // Lifetime bankruptcies
  oldestAccountAge: number;         // Days since first credit
}

type CreditEvent = {
  time: GameTime;
  type: 'payment_on_time' | 'payment_late' | 'payment_missed' |
        'default' | 'payoff' | 'bankruptcy';
  amount: number;
  lenderId: string;
};
```

### Score Calculation (Weighted Factors)

| Factor | Weight | Description |
|--------|--------|-------------|
| Payment History | 35% | On-time vs late/missed payments |
| Credit Utilization | 30% | Current debt / total credit limit |
| Credit Age | 15% | Length of credit history |
| Credit Mix | 10% | Variety of loan types |
| New Credit | 10% | Recent inquiries (too many = risky) |

### Score Tiers & Effects

| Tier | Score | Base Rate Modifier | Max Loan-to-Value |
|------|-------|-------------------|-------------------|
| Excellent | 750+ | -2% | 95% |
| Good | 700-749 | 0% | 85% |
| Fair | 650-699 | +2% | 70% |
| Poor | 550-649 | +5% | 50% |
| Very Poor | 300-549 | +10% or denied | 25% (loan sharks only) |

### New Player Starting Score

- **Day 1**: Score 650 (Fair) - "No credit history"
- This intentionally limits early borrowing
- Must build credit through small loans paid on time
- Reaches "Good" after ~30 days of responsible credit use

---

## Part 2: Lender Types

### 2.1 Counters Guild (Traditional Banking)

The **Counters Guild** operates the interstellar banking network. Conservative, by-the-book, best rates for qualified borrowers.

```typescript
interface CountersGuildLoan {
  type: 'personal' | 'ship_mortgage' | 'cargo_line';
  requirements: {
    minCreditScore: number;
    minAccountAge: number;        // Days of credit history
    maxDebtToIncome: number;      // e.g., 0.4 = 40%
    collateralRequired: boolean;
  };
  terms: {
    baseRate: number;             // Annual rate
    termDays: number;
    earlyPaymentPenalty: number;  // % of remaining interest
  };
}
```

**Loan Products:**

| Product | Min Score | Base Rate | Term | Collateral | Use Case |
|---------|-----------|-----------|------|------------|----------|
| Starter Loan | 600 | 12%/year | 30 days | None | Build credit |
| Personal Loan | 680 | 8%/year | 90 days | None | General use |
| Ship Mortgage | 700 | 6%/year | 180 days | Ship | Buy ships |
| Cargo Line | 720 | 10%/year | Revolving | Cargo | Trade financing |
| Premium Line | 780 | 4%/year | Revolving | Ship | Best rates |

**Bank Behavior (Rational Actor):**
- Denies loans that don't meet risk criteria
- Adjusts rates based on individual risk profile
- Reports all activity to credit bureaus
- Sells delinquent debt to collection agencies
- Won't lend to players with recent bankruptcy (<90 days)

### 2.2 Faction Banks

Each major faction operates financial services with **relationship-based lending**.

```typescript
interface FactionLending {
  factionId: FactionId;
  reputationThreshold: number;    // Min rep to access
  rateModifier: number;           // Based on reputation
  specialProducts: LoanProduct[];
  collectionMethod: 'legal' | 'aggressive' | 'violent';
}
```

**Faction Lending Profiles:**

| Faction | Min Rep | Rate Modifier | Special Product | Collection |
|---------|---------|---------------|-----------------|------------|
| GTTC | Neutral | Standard | Trade financing | Legal |
| Highbeam | Friendly | -1% per tier | Ship leasing | Legal |
| 5th Legion | Friendly | -2% per tier | Military surplus loans | Aggressive |
| Ashen Knives | Neutral | Standard | Smuggling insurance | Violent |
| Haridasva Cartel | Any | +3% base | No-questions loans | Violent |
| Cobalt Syndicate | Any | +5% base | Emergency cash | Very violent |

**Reputation Effects on Rates:**
```
Hostile:     Cannot borrow
Unfriendly:  +3% rate
Neutral:     Base rate
Friendly:    -2% rate
Allied:      -4% rate, higher limits
```

### 2.3 Loan Sharks (Shadow Finance)

When legitimate lenders won't help, the **shadow banking** system will - at a price.

**Cobalt Syndicate Lending:**
- No credit check
- No collateral required
- 2-3% **weekly** interest (100%+ annually)
- Violent collection: hull damage, cargo seizure, bounty hunters
- Available anywhere Syndicate has presence

**Mechanics:**
```typescript
interface LoanSharkDebt {
  principal: number;
  weeklyRate: number;             // 0.02-0.05 (2-5% weekly)
  missedPayments: number;
  collectionStage: 'warning' | 'threats' | 'enforcement' | 'bounty';
}

// Collection escalation:
// 1 missed: Warning message
// 2 missed: Threats, -reputation with faction
// 3 missed: "Enforcement" - random attacks, cargo theft
// 4+ missed: Bounty placed, hunted across systems
```

### 2.4 Trade Financing (Cargo-Specific)

Short-term loans specifically for purchasing cargo, secured by the cargo itself.

```typescript
interface CargoFinancing {
  commodityId: CommodityId;
  financedAmount: number;
  rate: number;                   // Based on commodity volatility
  dueOnSale: boolean;             // Auto-repay when cargo sold
  marginCall: number;             // If cargo value drops below this %
}
```

**How It Works:**
1. Player wants to buy 1000 CGC of grain but has 500 CGC
2. Takes cargo loan for 500 CGC at 1% (commodity-secured)
3. Grain is marked as collateral
4. When grain is sold, loan auto-repays from proceeds
5. If grain price drops >20%, margin call triggers

**Rates by Commodity Risk:**

| Category | Base Rate | Margin Call |
|----------|-----------|-------------|
| Staples (grain, ore) | 0.5%/week | 30% drop |
| Standard goods | 1%/week | 25% drop |
| Volatile (tech) | 2%/week | 20% drop |
| Contraband | 5%/week | 15% drop |

---

## Part 3: Interest Rate Calculation

Banks calculate rates using a **risk-based pricing model**:

```typescript
function calculateInterestRate(
  lender: Lender,
  borrower: CreditProfile,
  loan: LoanApplication
): number {
  // Base rate (economic conditions)
  let rate = lender.baseRate;

  // Credit score adjustment
  rate += getCreditScoreSpread(borrower.score);

  // Collateral adjustment
  if (loan.collateral) {
    const ltv = loan.amount / loan.collateral.value;
    rate -= getCollateralDiscount(ltv);
  }

  // Relationship adjustment (factions)
  if (lender.factionId) {
    rate += getReputationAdjustment(borrower, lender.factionId);
  }

  // Loan term adjustment (longer = higher)
  rate += loan.termDays * 0.001; // +0.1% per 100 days

  // Debt-to-income check
  const dti = borrower.totalDebt / borrower.estimatedIncome;
  if (dti > 0.3) rate += (dti - 0.3) * 10; // Penalty for high DTI

  // Market conditions (optional: economic events)
  rate += getCurrentMarketSpread();

  return Math.max(rate, lender.floorRate);
}
```

### Example Rate Calculations

**Scenario 1: New Player, Small Loan**
- Credit score: 650 (new, no history)
- Loan: 2000 CGC personal loan
- No collateral
- Counters Guild base rate: 8%
- Credit adjustment: +2% (Fair tier)
- **Final rate: 10%/year (~0.19%/week)**

**Scenario 2: Established Player, Ship Mortgage**
- Credit score: 740 (Good, 60 days history)
- Loan: 15000 CGC for Courier
- Collateral: Ship (LTV 85%)
- Counters Guild mortgage rate: 6%
- Credit adjustment: 0% (Good tier)
- Collateral discount: -1% (secured)
- **Final rate: 5%/year (~0.10%/week)**

**Scenario 3: Desperate Player, Loan Shark**
- Credit score: 480 (Very Poor, recent default)
- Loan: 3000 CGC emergency
- No collateral
- Cobalt Syndicate: No credit check
- **Rate: 3%/week (156%/year)**

---

## Part 4: Loan Lifecycle

### 4.1 Application Process

```typescript
interface LoanApplication {
  lenderId: string;
  productType: LoanProductType;
  amount: number;
  purpose: string;
  termDays: number;
  collateralOffered?: ShipId | 'cargo';
}

interface LoanDecision {
  approved: boolean;
  reason?: string;
  offeredTerms?: {
    amount: number;          // May be less than requested
    rate: number;
    termDays: number;
    weeklyPayment: number;
    totalInterest: number;
  };
}
```

**Application Flow:**
1. Player selects lender and product
2. System runs credit check (inquiry recorded)
3. Lender evaluates risk factors
4. Returns approval/denial with terms
5. Player accepts or declines
6. If accepted, funds disbursed, payments scheduled

### 4.2 Payment Schedule

```typescript
interface LoanAccount {
  id: string;
  lenderId: string;
  principal: number;
  rate: number;
  termDays: number;
  startDate: GameTime;

  // Current state
  balance: number;
  nextPaymentDue: GameTime;
  nextPaymentAmount: number;

  // History
  paymentsMade: number;
  paymentsOnTime: number;
  paymentsMissed: number;

  // Status
  status: 'current' | 'late' | 'delinquent' | 'default' | 'paid_off';
}
```

**Payment Types:**
1. **Weekly payments** - Standard for most loans
2. **Balloon payment** - All due at end (cargo financing)
3. **Interest-only** - Pay interest, principal due at end
4. **Revolving** - Pay minimum or any amount (credit lines)

### 4.3 Delinquency & Default

```
Payment Due
    │
    ├── Paid on time → Credit +5 points
    │
    └── Not paid
        │
        ├── Grace period (3 days) → No penalty
        │
        └── After grace period
            │
            ├── Late fee (5% of payment)
            ├── Credit -10 points
            │
            └── 7 days late → "Delinquent"
                │
                ├── Credit -25 points
                ├── Rate increases +2%
                │
                └── 30 days late → "Default"
                    │
                    ├── Credit -100 points
                    ├── Debt sold to collections
                    ├── Collateral seized
                    └── Legal/violent collection begins
```

---

## Part 5: Bankruptcy & Recovery

### 5.1 Bankruptcy Trigger

Bankruptcy is **not automatic** when credits go negative. Instead:

```typescript
interface FinancialState {
  credits: number;
  totalDebt: number;
  totalAssets: number;           // Ship value + cargo value
  netWorth: number;              // credits + assets - debt
  weeklyIncome: number;          // Estimated from recent trades
  weeklyExpenses: number;        // Wages, maintenance, payments

  // Bankruptcy triggers when:
  // 1. Net worth < 0 for 14 consecutive days
  // 2. AND unable to make minimum debt payments
  // 3. AND no viable path to recovery
}
```

### 5.2 Pre-Bankruptcy Options

Before bankruptcy, player has options:

1. **Debt Restructuring**
   - Negotiate with lenders for lower payments
   - Extends term, may reduce rate
   - Requires some payment history

2. **Asset Liquidation**
   - Sell ship for 50% value
   - Sell cargo at current prices
   - Fire crew (save wages)

3. **Faction Bailout**
   - Allied faction may offer emergency loan
   - Creates obligation (missions, exclusive trading)

4. **Work-for-Hire**
   - Take crew job on NPC ship while keeping your ship docked
   - Earn wage to pay down debt
   - Ship not seized while "making good faith effort"

### 5.3 Bankruptcy Process

If player declares bankruptcy (or is forced into it):

```typescript
interface BankruptcyProceedings {
  filedAt: GameTime;
  totalDebt: number;

  // Asset disposition
  shipSeized: boolean;
  cargoSeized: boolean;
  hqSeized: boolean;
  fleetSeized: boolean;

  // Debt resolution
  debtsDischarged: LoanAccount[];  // Wiped out
  debtsReaffirmed: LoanAccount[];  // Still owe (secured)

  // Recovery path
  employmentOffer?: {
    shipId: ShipId;
    role: CrewRole;
    wage: number;
    employer: string;
  };
}
```

**Bankruptcy Consequences:**
1. Credit score drops to 350
2. All unsecured debt discharged (wiped)
3. Secured debt: collateral seized
4. Cannot get new credit for 90 days
5. Factions that lost money: reputation hit
6. Offered "work as crew" employment

### 5.4 Recovery Path: Work as Crew

```typescript
interface CrewEmployment {
  shipId: ShipId;                 // NPC ship
  role: CrewRole;                 // Usually 'cargo_master' or 'general'
  wage: number;                   // 50-100 CGC/day
  employer: FactionId;

  // Progress
  daysWorked: number;
  savingsTarget: number;          // When you can buy a shuttle

  // Events
  canQuit: boolean;               // After 30 days
  promotionAvailable: boolean;    // Better wage
  opportunityEvent: boolean;      // Chance to get back in the game
}
```

**Recovery Mechanics:**
- Earn 50-100 CGC/day as crew
- No expenses (employer covers)
- After ~50 days, can afford shuttle (5000 CGC)
- Credit score slowly recovers (+5/week after 90 days)
- Special events can accelerate recovery:
  - Find salvage worth money
  - Win gambling (Haridasva)
  - Faction offers ship in exchange for mission

---

## Part 6: Player Affordances & Learning Curve

### 6.1 Credit-Builder Loans (Real Banking Product)

Banks offer small "credit-builder" loans to people with no history - this is a real product that exists because banks profit from creating new creditworthy customers:

```typescript
const CREDIT_BUILDER_LOAN = {
  name: "Counters Guild Credit Builder",
  amount: 2000,
  rate: 0.08,              // 8%/year - standard unsecured rate
  termDays: 60,
  weeklyPayment: 260,
  requirements: {
    minCreditScore: 0,     // Designed for no-history borrowers
    maxCreditScore: 680,   // Not available to established borrowers
    maxExistingDebt: 0,    // First loan only
  },
  bankRationale: "Low amount limits risk. Successful repayment creates
                  loyal customer for larger future products."
};
```

**Why banks offer this (rational self-interest):**
- Low loan amount = limited downside risk
- Builds customer relationship early
- Successful borrowers become profitable long-term customers
- 8% rate is still profitable for the bank
- Creates credit history that qualifies them for bigger loans later

### 6.2 Financial Advisor (Help System)

```typescript
interface FinancialAdvisor {
  // Warnings
  warnHighDebt(): void;           // "Your debt-to-income is high"
  warnMissedPayment(): void;      // "Payment due tomorrow!"
  warnBadLoan(): void;            // "This loan shark rate is predatory"

  // Recommendations
  suggestRefinance(): void;       // "You qualify for lower rate now"
  suggestPayoff(): void;          // "Pay off high-interest first"
  suggestCreditBuild(): void;     // "Small loan would build credit"

  // Education
  explainCreditScore(): void;
  explainInterestRates(): void;
  explainCollateral(): void;
}
```

### 6.3 Natural Learning Curve (No Artificial Scaling)

The world behaves consistently from day 1. The learning curve emerges naturally:

| Constraint | Effect |
|------------|--------|
| **No credit history** | New players start at 650, can only access starter loans |
| **Limited capital** | 10k starting credits limits exposure to bad decisions |
| **Credit building takes time** | Must pay off small loans before qualifying for large ones |
| **Collateral requirements** | Big loans need assets you don't have yet |
| **Reputation requirements** | Faction loans need relationship you haven't built |

This means a player *could* take a loan shark loan on day 1 and face violent collection on day 8. The game doesn't protect them - but they'd have to actively seek out the Cobalt Syndicate and ignore the obvious warning signs (high rates, shady location).

### 6.4 Realistic Constraints (Not Artificial Safety Rails)

These aren't player protections - they're how the world actually works:

1. **Banks won't lend more than they can recover** - Loan-to-value ratios are bank policy, not player protection. A bank won't give you 50k unsecured because *they'd* lose money.

2. **Loan sharks have limited capital** - Even the Syndicate won't extend unlimited credit to an unknown trader. You build trust (and debt capacity) over time.

3. **Work-as-crew exists because ships need crew** - NPC captains will hire desperate people. This isn't a safety net, it's the labor market.

4. **Bankruptcy has legal process** - Courts (where they exist) take time. In lawless space, "bankruptcy" means fleeing your creditors.

5. **Repeat bankruptcy destroys reputation** - Not a cooldown, but realistic consequence. No one lends to serial defaulters.

The only true "affordance" is that the game always has *some* path forward, even if it's grinding as crew for months. This is a design choice to avoid hard game-overs, but it's implemented as world mechanics (labor demand exists) not artificial protection.

---

## Part 7: Min-Max Opportunities

### 7.1 Credit Arbitrage

Clever players can exploit rate differentials:

```
1. Build credit to 750+ (excellent)
2. Borrow from Counters Guild at 4%
3. Use funds for cargo with 20%+ margin
4. Profit = margin - interest
5. Repeat with larger loans
```

### 7.2 Faction Rate Shopping

```
1. Build Allied status with Highbeam
2. Get ship mortgage at 2% (6% base - 4% allied)
3. Better than any bank rate
4. Requires investment in faction relationship
```

### 7.3 Cargo Financing Leverage

```
1. Have 5000 CGC, want to buy 10000 CGC cargo
2. Take cargo loan for 5000 CGC at 1%/week
3. Buy 10000 CGC grain at Port Nusantara (50 CGC each)
4. Sell at Lazuna for 70 CGC each = 14000 CGC
5. Repay loan: 5050 CGC
6. Profit: 14000 - 5000 - 5050 = 3950 CGC
7. Without loan: 5000 → 7000 = 2000 CGC profit
8. Leverage doubled the profit!
```

### 7.4 Strategic Default

Sometimes default is optimal:

```
1. Take unsecured loan for 5000 CGC
2. Buy cargo, make profitable trade
3. Realize you can't repay
4. Default, take credit hit
5. Work as crew for 90 days
6. Credit recovers, debt discharged
7. Net positive if profit > opportunity cost
```

(Banks counter this by requiring collateral for larger loans)

### 7.5 Bankruptcy Timing

```
1. About to go bankrupt with 3 loans
2. Pay off the secured loan first (keep ship)
3. Default on unsecured loans
4. Bankruptcy discharges unsecured debt
5. Keep ship, lose credit score
6. Rebuild with ship intact
```

---

## Part 8: Implementation Phases

### Phase 1: Core Credit System
- Credit score calculation
- Score persistence in game state
- Basic score display in UI

### Phase 2: Counters Guild Lending
- Personal loans
- Ship mortgages
- Payment processing
- Late fees and delinquency

### Phase 3: Faction Integration
- Faction-based lending
- Reputation effects on rates
- Faction-specific products

### Phase 4: Cargo Financing
- Trade financing system
- Margin calls
- Auto-repayment on sale

### Phase 5: Loan Sharks
- Shadow banking
- Violent collection
- Bounty system integration

### Phase 6: Bankruptcy System
- Full bankruptcy mechanics
- Work-as-crew gameplay
- Recovery path

### Phase 7: Advanced Features
- Refinancing
- Credit line management
- Financial advisor AI
- Economic events affecting rates

---

## Part 9: Data Structures

### New Types

```typescript
// Credit System
type CreditTier = 'excellent' | 'good' | 'fair' | 'poor' | 'very_poor';

interface CreditProfile {
  score: number;
  tier: CreditTier;
  history: CreditEvent[];
  inquiries: CreditInquiry[];
  bankruptcies: BankruptcyRecord[];
  oldestAccountDate: GameTime;
}

// Lending
type LenderType = 'bank' | 'faction' | 'trade_finance' | 'loan_shark';
type LoanStatus = 'application' | 'active' | 'paid_off' | 'late' | 'delinquent' | 'default' | 'collections';
type LoanType = 'personal' | 'ship_mortgage' | 'cargo_line' | 'emergency';

interface Lender {
  id: string;
  name: string;
  type: LenderType;
  factionId?: FactionId;
  products: LoanProduct[];
  collectionMethod: CollectionMethod;
}

interface LoanProduct {
  id: string;
  name: string;
  type: LoanType;
  minAmount: number;
  maxAmount: number;
  baseRate: number;
  termRange: { min: number; max: number };
  requirements: LoanRequirements;
  collateralRequired: boolean;
}

interface LoanAccount {
  id: string;
  lenderId: string;
  productId: string;

  // Terms
  principal: number;
  rate: number;
  termDays: number;
  weeklyPayment: number;

  // State
  balance: number;
  status: LoanStatus;
  startDate: GameTime;
  nextPaymentDue: GameTime;

  // Collateral
  collateral?: {
    type: 'ship' | 'cargo' | 'hq';
    id: string;
    valueAtOrigination: number;
  };

  // History
  payments: PaymentRecord[];
}

// Bankruptcy
interface BankruptcyRecord {
  filedAt: GameTime;
  dischargedAt: GameTime;
  debtsWrittenOff: number;
  assetsLiquidated: string[];
}

// Employment (recovery)
interface CrewEmployment {
  active: boolean;
  shipId: ShipId;
  shipName: string;
  employer: string;
  role: CrewRole;
  wage: number;
  startDate: GameTime;
  savings: number;
}
```

### GameState Extensions

```typescript
interface GameState {
  // ... existing fields

  finance: {
    credit: CreditProfile;
    loans: Record<string, LoanAccount>;
    lenders: Record<string, Lender>;
    employment?: CrewEmployment;

    // Aggregate stats
    totalDebt: number;
    weeklyPayments: number;
    creditUtilization: number;
  };
}
```

---

## Part 10: UI Requirements

### Finance Panel (New Tab)

```
╔═══════════════════════════════════════════════════════════╗
║                     FINANCE                                ║
╠═══════════════════════════════════════════════════════════╣
║  Credit Score: 724 (GOOD)           ████████░░ 85%        ║
║  ┌─────────────────────────────────────────────────────┐  ║
║  │ Total Debt: 8,500 CGC    Weekly Payments: 425 CGC   │  ║
║  │ Net Worth: 12,300 CGC    Debt-to-Income: 32%        │  ║
║  └─────────────────────────────────────────────────────┘  ║
║                                                           ║
║  ACTIVE LOANS                                             ║
║  ┌─────────────────────────────────────────────────────┐  ║
║  │ Ship Mortgage (Counters Guild)                      │  ║
║  │   Balance: 6,200 CGC @ 5.2%  Payment: 300/week     │  ║
║  │   Status: CURRENT  Next due: Day 45                 │  ║
║  │   [Pay Now] [Pay Extra] [Details]                   │  ║
║  ├─────────────────────────────────────────────────────┤  ║
║  │ Cargo Line (GTTC)                                   │  ║
║  │   Balance: 2,300 CGC @ 8%    Limit: 5,000 CGC      │  ║
║  │   Status: CURRENT  Min payment: 125/week            │  ║
║  │   [Pay Now] [Draw More] [Details]                   │  ║
║  └─────────────────────────────────────────────────────┘  ║
║                                                           ║
║  [Apply for Loan]  [View Credit Report]  [Find Lenders]   ║
╚═══════════════════════════════════════════════════════════╝
```

### Loan Application Modal

```
╔═══════════════════════════════════════════════════════════╗
║              LOAN APPLICATION - Counters Guild            ║
╠═══════════════════════════════════════════════════════════╣
║  Product: Ship Mortgage                                   ║
║                                                           ║
║  Amount Requested: [____10000____] CGC                    ║
║  Term: [_90 days_▼]                                       ║
║  Collateral: [_Wanderer (Shuttle)_▼]                      ║
║                                                           ║
║  ─────────────────────────────────────────────────────    ║
║  ESTIMATED TERMS                                          ║
║                                                           ║
║  Your Credit Score: 724 (Good)                           ║
║  Base Rate: 6.0%                                          ║
║  Credit Adjustment: +0.0%                                 ║
║  Collateral Discount: -0.8%                               ║
║  ─────────────────────────────                            ║
║  Final Rate: 5.2% annually                                ║
║                                                           ║
║  Weekly Payment: ~285 CGC                                 ║
║  Total Interest: ~420 CGC                                 ║
║  Total Repayment: 10,420 CGC                              ║
║                                                           ║
║           [Cancel]  [Apply for Loan]                      ║
╚═══════════════════════════════════════════════════════════╝
```

---

## Part 11: Commands (CLI)

```
FINANCE COMMANDS
  credit             Show credit score and report
  loans              List active loans
  apply <lender>     Apply for loan
  pay <loan_id> [amt]  Make loan payment
  payoff <loan_id>   Pay off loan in full
  lenders            Show available lenders
  refinance <loan_id>  Refinance existing loan

BANKRUPTCY
  bankruptcy         File for bankruptcy (if eligible)

EMPLOYMENT (when bankrupt)
  work               Show current employment
  quit_job           Quit crew job (after 30 days)
  savings            Show recovery progress
```

---

## Summary

This system creates a realistic financial ecosystem where:

1. **Banks act rationally** - pricing risk, requiring collateral, denying bad loans
2. **Players can optimize** - arbitrage rates, leverage cargo, time credit building
3. **Learning curve exists** - tutorial loans, advisor warnings, gradual complexity
4. **Failure is recoverable** - bankruptcy leads to crew work, not game over
5. **Emergent gameplay** - finance interacts with factions, trading, reputation

The min-max depth comes from understanding how banks calculate rates and exploiting:
- Credit score optimization (payment timing)
- Collateral strategies (which assets to pledge)
- Faction relationships (rate discounts)
- Cargo leverage (multiply profits)
- Strategic default (when math favors it)

Ready to implement when approved.
