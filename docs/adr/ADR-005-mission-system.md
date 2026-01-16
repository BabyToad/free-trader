# ADR-005: Mission System Design

## Status
Accepted

## Context

The game needs structured gameplay goals beyond pure trading arbitrage. Faction missions provide:
- Directed objectives with rewards
- Faction reputation building
- Risk/reward choices (smuggling vs legal cargo)
- Narrative hooks and world-building

The event system (ADR-002) handles random encounters. Missions differ in that they:
- Are explicitly offered and accepted
- Have deadlines and explicit success/failure conditions
- Grant predictable rewards tied to faction relationships
- Can be tracked across multiple game sessions

## Decision

### Mission Lifecycle

```
[Generation] → [Available] → [Accepted] → [In Progress] → [Completed/Failed/Abandoned] → [Rewards Applied]
```

1. **Generation**: Missions generate at faction-controlled locations weekly
2. **Available**: Player can view missions at mission board
3. **Accepted**: Player takes mission (max 5 active)
4. **In Progress**: Player works toward completion
5. **Resolution**: Success, failure (deadline), or abandonment
6. **Rewards**: Credits, reputation, items applied to player

### Mission Structure

```typescript
interface Mission {
  id: MissionId
  type: MissionType
  factionId: FactionId
  title: string
  description: string

  // Requirements
  origin: LocationId          // Where mission starts
  destination?: LocationId    // Where to deliver (cargo/passenger)
  cargo?: { commodityId: CommodityId; quantity: number }
  target?: ShipId             // For bounty missions

  // Time constraints
  offeredAt: number           // Game time when generated
  deadline: number            // Game time when expires
  expiresFromBoardAt: number  // When removed from board if not accepted

  // Rewards
  reward: {
    credits: number
    reputation: number        // With issuing faction
    items?: CargoItem[]       // Bonus cargo
  }

  // State
  status: 'available' | 'active' | 'completed' | 'failed' | 'abandoned'
  acceptedAt?: number
  completedAt?: number
}

type MissionType =
  | 'cargo_delivery'      // Transport goods A→B
  | 'smuggling_run'       // Illegal goods, avoid detection
  | 'passenger_transport' // VIP to destination
  | 'courier'             // Data chip delivery
  | 'bounty'              // Eliminate target (Phase 5)
  | 'salvage'             // Retrieve cargo from location
```

### Mission Types (Phase 4)

| Type | Description | Requirements | Reward Range |
|------|-------------|--------------|--------------|
| `cargo_delivery` | Transport legal goods | Cargo space | 500-5000 CGC + 5-15 rep |
| `smuggling_run` | Illegal goods, avoid inspections | Cargo space, low law tolerance | 2000-10000 CGC + criminal rep |
| `passenger_transport` | VIP requires cabin | Crew quarter | 1000-3000 CGC + faction access |
| `courier` | Data chip (1 cargo slot) | Minimal | 200-1000 CGC + intel |
| `salvage` | Retrieve goods from wreck | Cargo space | Goods + 500-2000 CGC |

Note: `bounty` type deferred to Phase 5 (requires ship combat).

### Generation Algorithm

```typescript
function generateMissions(
  state: GameState,
  locationId: LocationId,
  rng: SeededRandom
): Mission[] {
  const location = state.locations[locationId]
  const faction = state.factions[location.dominantFaction]
  const playerRep = getReputation(state.player, faction.id)

  // Base mission count: 2-4 per location per week
  const count = rng.int(2, 4)
  const missions: Mission[] = []

  for (let i = 0; i < count; i++) {
    // Type selection based on faction and player reputation
    const type = selectMissionType(faction, playerRep, rng)

    // Generate appropriate mission
    const mission = generateMissionOfType(type, location, faction, state, rng)
    if (mission) {
      missions.push(mission)
    }
  }

  return missions
}
```

### Reputation Thresholds

| Rep Level | Access |
|-----------|--------|
| < -50 | No missions from faction |
| -50 to 0 | Basic cargo delivery only |
| 0 to 25 | + Courier, passenger |
| 25 to 50 | + Smuggling (if criminal faction) |
| 50+ | + High-value missions, better rewards |

### Reward Scaling

```typescript
function calculateReward(
  basePay: number,
  distance: number,
  deadline: number,
  playerRep: number,
  rng: SeededRandom
): { credits: number; reputation: number } {
  // Distance bonus
  let credits = basePay + (distance * 10)

  // Tight deadline bonus (50% more for rush jobs)
  const standardTime = distance * 4 // 4 hours per distance unit
  if (deadline < standardTime * 1.5) {
    credits *= 1.5
  }

  // Reputation modifier (better rep = slightly better pay)
  credits *= 1 + (playerRep / 200) // ±50% at extremes

  // Randomize ±15%
  credits *= 0.85 + rng.next() * 0.3

  return {
    credits: Math.round(credits),
    reputation: Math.round(5 + distance / 10)
  }
}
```

### Deadline Mechanics

- **Standard deadline**: 2x estimated travel time + 24 hours buffer
- **Rush missions**: 1.5x travel time (higher pay)
- **Extended missions**: 3x travel time (lower pay, easier)

When deadline passes:
1. Mission status → 'failed'
2. Reputation penalty: -50% of potential gain
3. Any mission cargo confiscated (if using faction-provided goods)

### Commands

```typescript
type Command =
  // ... existing commands ...
  | { type: 'list_missions' }                    // View available at current location
  | { type: 'accept_mission'; missionId: string }
  | { type: 'abandon_mission'; missionId: string }
  | { type: 'complete_mission'; missionId: string }
  | { type: 'mission_status' }                   // View active missions
```

### Completion Detection

**Auto-detection** where possible:
- `cargo_delivery`: When player docks at destination with cargo
- `courier`: When player docks at destination with data chip
- `passenger_transport`: When player docks at destination
- `smuggling_run`: Same as cargo_delivery (but player must avoid inspections)
- `salvage`: When player has salvage cargo from specified location

**Manual trigger** for ambiguous cases:
- Player uses `complete_mission` command when at destination

### File Structure

```
packages/core/src/missions/
├── index.ts       # Public exports
├── types.ts       # Mission interfaces
├── generator.ts   # Mission creation logic
├── tracker.ts     # Active mission management
└── defaults.ts    # Default mission templates
```

### Integration Points

```typescript
// In Game constructor
this.state.missions = {
  available: {},  // LocationId → Mission[]
  active: [],     // Player's accepted missions
  completed: [],  // History
}

// In Game.tickHour() - weekly generation
if (state.time % 168 === 0) {
  this.refreshMissionBoards()
}

// In Game.cmdDock() - check mission completion
this.checkMissionCompletion()

// In Game.checkMissionCompletion() - auto-complete on dock
for (const mission of state.missions.active) {
  if (this.isMissionComplete(mission)) {
    this.completeMission(mission)
  }
}
```

### GameState Changes

```typescript
interface GameState {
  // ... existing fields ...
  missions: {
    available: Record<LocationId, Mission[]>
    active: Mission[]
    completed: Mission[]
  }
}
```

### Invariants

```typescript
// Enforce in tests
assert(player.activeMissions.length <= 5, 'Max 5 active missions')
assert(mission.deadline > state.time, 'Deadline must be in future when created')
assert(mission.reward.credits >= 0, 'Reward cannot be negative')
assert(mission.reward.reputation >= 0, 'Reputation reward cannot be negative')
```

## Consequences

### Positive
- Provides structured goals beyond pure trading
- Faction reputation becomes more meaningful
- Creates risk/reward choices (smuggling missions)
- Encourages exploration of full map (distant deliveries)
- Foundation for narrative missions in Phase 5

### Negative
- Adds complexity to game state
- Mission boards could feel repetitive without variety
- Auto-completion logic needs careful testing
- Deadline pressure may frustrate casual players

### Mitigations
- Start with 4-5 mission types, expand in Phase 5
- Vary mission descriptions using templates + RNG
- Clear auto-completion feedback in logs
- Include "extended deadline" missions for casual play
- Mission board refresh is weekly, not overwhelming

## Notes

- Requires event system (ADR-002) for smuggling inspections
- Requires faction reputation (ADR-003) for access control
- Bounty missions deferred to Phase 5 (needs ship combat)
- Consider "mission chains" in Phase 5 for narrative arcs
