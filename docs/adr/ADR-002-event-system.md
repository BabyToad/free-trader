# ADR-002: Event System Architecture

## Status
Accepted

## Context

The game needs dynamic events to create emergent gameplay:
- Random encounters during travel (pirates, patrols, merchants)
- Market disruptions (shortages, gluts, speculation)
- Faction activities (raids, blockades, conflicts)
- Opportunities (salvage, tips, missions)

Currently, the `GameEvent` type exists in `types.ts` with:
- `activeEvents` and `eventHistory` arrays in GameState
- Event effects defined (price_change, reputation_change, credits_change, cargo_damage, hull_damage, crew_morale)
- Choice-based resolution structure

However, **no triggers exist** - events never fire. We need an architecture that:
1. Fires events at appropriate times (travel, docking, periodic)
2. Supports player choices with requirements
3. Applies effects to game state
4. Maintains determinism (seeded RNG)

## Decision

### Event Lifecycle

```
[Trigger Check] → [Event Generation] → [Active Event] → [Player Choice] → [Effect Resolution] → [History]
```

1. **Trigger Check**: Each tick, check registered triggers against current state
2. **Event Generation**: Matching triggers generate events via factory functions
3. **Active Event**: Event added to `state.activeEvents`, blocks certain actions
4. **Player Choice**: Player responds via `respond_event` command
5. **Effect Resolution**: Apply effects based on choice
6. **History**: Move resolved event to `state.eventHistory`

### Trigger Types

```typescript
interface EventTrigger {
  id: string
  type: 'travel' | 'dock' | 'time' | 'state'
  condition: (state: GameState) => boolean
  probability: number  // 0-1, checked per tick
  cooldown?: number    // Hours before can fire again
  generator: (state: GameState, rng: SeededRandom) => GameEvent
}
```

| Type | When Checked | Example |
|------|--------------|---------|
| `travel` | Each hour while traveling | Pirate encounter, patrol inspection |
| `dock` | When docking completes | Customs inspection, market news |
| `time` | Every 168 hours (weekly) | Sector news, market shifts |
| `state` | Each tick | Low fuel warning, bankruptcy |

### Event Structure (existing, unchanged)

```typescript
interface GameEvent {
  id: string
  type: 'news' | 'market' | 'encounter' | 'faction' | 'personal' | 'opportunity'
  title: string
  description: string
  triggeredAt: number
  expiresAt: number
  effects: EventEffect[]
  choices?: EventChoice[]
}
```

### Effect Resolution Order

When a choice is made:
1. Validate choice requirements (credits, reputation, items)
2. Apply effects in order: credits → cargo → hull → fuel → reputation → crew
3. Log the outcome
4. Move event to history

### Blocking Behavior

While an event with choices is active:
- Travel commands blocked (must resolve first)
- Trade commands blocked
- Time advancement paused (for urgent events)

Events without choices (news, market) don't block.

### File Structure

```
packages/core/src/events/
├── index.ts         # Public exports
├── triggers.ts      # Trigger registry and checking
├── generators.ts    # Event factory functions
├── processors.ts    # Effect application
└── defaults.ts      # Default trigger set
```

### Integration Points

```typescript
// In Game.tickHour()
private tickHour(): void {
  // ... existing code ...

  // Check event triggers
  this.checkEventTriggers()

  // Process timed events (expiration, decay)
  this.processActiveEvents()
}

// In Game.executeCommand()
case 'respond_event':
  return this.cmdRespondEvent(command.eventId, command.choiceIndex)
```

### Data-Driven Events

Events defined in `data/events.yaml`:

```yaml
triggers:
  - id: pirate_patrol
    type: travel
    probability: 0.02
    condition: high_hazard_route
    event:
      type: encounter
      title: "Corsair Patrol"
      description: "A pirate vessel emerges from the asteroid field..."
      duration: 24  # Hours until expires
      choices:
        - label: "Run"
          requirements: { fuel: 10 }
          effects:
            - type: fuel_cost
              amount: 10
            - type: hull_damage_chance
              probability: 0.3
              amount: 5
        - label: "Surrender cargo"
          effects:
            - type: cargo_loss
              percentage: 0.5
        - label: "Pay tribute"
          requirements: { credits: 500 }
          effects:
            - type: credits_change
              amount: -500
```

## Consequences

### Positive
- Events fire predictably based on game state
- Deterministic with seeded RNG (reproducible for testing)
- Data-driven events allow content expansion without code changes
- Clear lifecycle makes debugging easy
- Blocking behavior creates meaningful decisions

### Negative
- Blocking events could frustrate players if too frequent
- Need to balance trigger probabilities carefully
- Event expiration creates time pressure (may need "ignore" option)
- Increases tick complexity (performance consideration)

### Mitigations
- Tune probabilities in Stage 4.11 (Balance)
- Add cooldowns to prevent event spam
- Non-blocking events for news/market (information only)
- Profile tick performance, optimize if needed

## Notes

- Event system is foundation for Stage 4.6 (Smuggling), 4.8 (Missions), 4.9 (News)
- Types already exist in `packages/core/src/types.ts` lines 350-390
- Test with deterministic seed to verify event reproducibility
- Consider adding `urgent` flag for events that pause time
