# ADR-003: Faction Reputation Mechanics

## Status
Accepted

## Context

The game has 15+ factions with defined `tradeModifier` values, and players have `FactionReputation` tracking (-100 to 100). However, reputation currently has **no gameplay effect**:
- Trading prices ignore faction standing
- All locations are accessible regardless of reputation
- No consequences for actions that should affect reputation

We need reputation to matter for:
1. Trade pricing (allies get discounts, enemies pay premiums)
2. Location access (hostile factions deny docking)
3. Event availability (reputation gates certain missions/opportunities)
4. Alliance spillover (helping allies affects their allies/enemies)

## Decision

### Reputation Scale

```
-100 ────────── 0 ────────── +100
Hostile      Neutral       Allied
```

| Range | Status | Effects |
|-------|--------|---------|
| -100 to -75 | Hostile | Denied docking, attacked on sight |
| -74 to -25 | Unfriendly | Trade markup 25%, restricted access |
| -24 to +24 | Neutral | Base faction tradeModifier applies |
| +25 to +74 | Friendly | Trade discount 10% |
| +75 to +100 | Allied | Trade discount 25%, special access |

### Trade Modifier Formula

When buying/selling at a location controlled by faction F:

```typescript
function calculateReputationModifier(reputation: number): number {
  if (reputation >= 75) {
    // Allied: 25% discount
    return 0.75;
  } else if (reputation >= 25) {
    // Friendly: 10% discount
    return 0.90;
  } else if (reputation >= -24) {
    // Neutral: no modifier
    return 1.0;
  } else if (reputation >= -74) {
    // Unfriendly: 25% markup
    return 1.25;
  } else {
    // Hostile: shouldn't be trading (access denied)
    return 1.50;
  }
}

// Final price calculation
finalPrice = basePrice * location.marketModifier * faction.tradeModifier * reputationModifier
```

### Access Restrictions

Add `minReputation` to Faction type:

```typescript
interface Faction {
  // ... existing fields ...
  minReputation: number;  // Minimum rep to dock at controlled locations (-100 to 100)
}
```

| Faction Type | Typical minReputation |
|--------------|----------------------|
| Great Power | -50 (tolerant of neutrals) |
| Trading Company | -75 (commerce-focused) |
| Criminal | -50 (selective) |
| Military | -25 (strict) |
| Religious | -75 (welcoming) |

When player attempts to dock at faction-controlled location:
1. Check player's reputation with dominant faction
2. If reputation < minReputation, deny docking with message
3. If hostile (-75 or below), may trigger hostile encounter instead

### Reputation Changes

| Action | Effect |
|--------|--------|
| Buying goods | +0.5 rep per 1000 CGC spent |
| Selling goods | +0.5 rep per 1000 CGC earned |
| Completing faction mission | +5 to +25 based on difficulty |
| Trading contraband in their space | -10 per incident |
| Caught smuggling | -20 rep |
| Attacking faction ships | -50 per ship |
| Helping faction (events) | +5 to +15 based on choice |
| Harming faction (events) | -5 to -15 based on choice |

### Reputation Spillover

When reputation changes with faction A:

```typescript
function applyReputationSpillover(
  state: GameState,
  factionId: string,
  change: number
): void {
  const faction = state.factions[factionId];

  for (const [otherId, relationship] of Object.entries(faction.relationships)) {
    // Relationship: -100 (enemies) to +100 (allies)
    const spilloverFactor = relationship / 100;
    const spilloverAmount = Math.round(change * spilloverFactor * 0.25);

    if (spilloverAmount !== 0) {
      adjustReputation(state, otherId, spilloverAmount);
    }
  }
}
```

Example: Gaining +20 with Cobalt Syndicate (allied +80 with Maelstrom Corsairs):
- Spillover to Corsairs: +20 * (80/100) * 0.25 = +4

### Reputation Decay

Reputation drifts toward 0 over time:
- Decay rate: 1 point per 30 days toward neutral
- Only applies to inactive relationships (>30 days since interaction)
- Minimum drift: doesn't cross neutral (positive stays positive until interaction)

```typescript
// In weekly tick
function processReputationDecay(state: GameState): void {
  const thirtyDaysAgo = state.time - (30 * 24);

  for (const rep of state.player.reputation) {
    if (rep.lastInteraction < thirtyDaysAgo && rep.reputation !== 0) {
      const decayAmount = Math.sign(rep.reputation);
      rep.reputation -= decayAmount;
    }
  }
}
```

### Implementation Order

1. Add `minReputation` field to Faction type
2. Modify `cmdBuy`/`cmdSell` to apply reputation modifiers
3. Modify `cmdDock` to check access restrictions
4. Add reputation change effects to trading
5. Implement spillover in event processor

## Consequences

### Positive
- Faction relationships become meaningful
- Creates trading strategy depth (cultivate allies)
- Enables faction mission system (Stage 4.8)
- Smuggling becomes risky (hostile faction territories)
- Emergent stories from faction interactions

### Negative
- New players may stumble into hostile territory
- Need to communicate reputation effects clearly in UI
- Spillover could create cascading hostility
- Adds complexity to pricing display

### Mitigations
- Start player at neutral (0) with all factions
- Most factions have low minReputation (-75 or lower)
- UI shows reputation effects on price calculations
- Spillover factor (0.25) keeps cascades small
- News events warn about faction hostility before it's critical

## Notes

- Reputation is already tracked in `state.player.reputation[]`
- Faction relationships already exist in `faction.relationships`
- Event system (Stage 4.1) provides hooks for reputation changes
- UI updates needed in Stage 4.10 to display reputation effects
