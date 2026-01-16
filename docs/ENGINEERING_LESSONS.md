# Engineering Lessons

Technical patterns and anti-patterns discovered through playtesting Free Trader.

---

## State Machine Awareness

### Problem
The game has implicit state (docked/undocked) that affects which commands are valid. UI code assumed a simple flow but reality was more complex:

```
Assumed: travel → fail → refuel → travel
Reality:
  - If docked: travel fails with STILL_DOCKED (fuel never checked)
  - If undocked: refuel fails (must be docked to refuel)
```

### Pattern
When combining operations that depend on state, explicitly handle all state combinations upfront rather than relying on error responses.

```typescript
// Bad: Try and react to errors
const result = await travel(dest)
if (result.error === 'INSUFFICIENT_FUEL') showRefuelPrompt()

// Good: Check state directly, handle all cases
const fuelNeeded = route.fuelCost
const currentFuel = ship.fuel
const isDocked = ship.docked

if (currentFuel < fuelNeeded) {
  // Need to refuel - this requires docking
  if (!isDocked) await dock()
  await refuel(fuelNeeded - currentFuel)
  await undock()
}
await travel(dest)
```

---

## Silent Failure Prevention

### Problem
When a command fails, the UI just returned without feedback. Users had no idea what went wrong.

```typescript
// Bad: Silent failure
const result = await execute(command)
if (!result.success) return  // User sees nothing
```

### Pattern
Every failure path must have user-visible feedback. Never just `return` from a handler without telling the user what happened.

```typescript
// Good: Explicit feedback
const result = await execute(command)
if (!result.success) {
  setError(result.message || 'Command failed')
  return
}
```

For complex multi-step operations, consider:
1. Show progress indicator during operation
2. Report which step failed
3. Leave system in a known state (or roll back)

---

## Client-Side Validation

### Problem
Original code made server round-trips to discover validation failures:

```typescript
// Bad: Server round-trip for predictable failure
const result = await travel(dest)  // Network call
if (result.error === 'INSUFFICIENT_FUEL') {
  // Now we know, but we wasted a round-trip
}
```

### Pattern
When you have the data client-side, do the validation locally. Faster UX, clearer code.

```typescript
// Good: Local validation
const route = routes.find(r => r.destinationId === dest)
if (ship.fuel < route.fuelCost) {
  showRefuelPrompt()  // Instant feedback
  return
}
await travel(dest)  // Only call when we know it will work
```

This applies when:
- Route data includes fuel costs
- Ship state includes current fuel, cargo, credits
- Market data includes prices
- Commodity data includes legal status per location

---

## Process Boundary Awareness

### Problem
MCP server (run by Claude Code) and HTTP server (started manually) had different in-memory states for the same session. This caused confusion during testing.

### Pattern
For consistent testing, either:
1. Use a single access method (just HTTP or just MCP)
2. Ensure session state is always persisted to disk between operations
3. Design for eventual consistency with clear refresh mechanisms

In Free Trader:
- Sessions persist to `~/.free-trader/sessions/`
- MCP and HTTP share the session layer code
- But in-memory game instances are separate
- UI has "Load" button to resync from disk

For future:
- Consider WebSocket for real-time sync between processes
- Or single process serving both MCP and HTTP

---

## Multi-Step Operation Design

### Problem
Complex operations (refuel + travel) required multiple commands in a specific order, with state checks between each.

### Pattern
For complex operations, consider:

**Option A: Composite Commands**
Add a single command that does the whole operation server-side:

```typescript
// Server-side composite
case 'refuel_and_travel':
  await this.cmdDock()
  await this.cmdRefuel(fuelNeeded)
  await this.cmdUndock()
  await this.cmdTravel(dest)
```

**Option B: Client-Side Orchestration**
Keep commands simple, orchestrate in UI with proper error handling:

```typescript
// Client-side orchestration
async function refuelAndTravel(dest: string, fuelNeeded: number) {
  const steps = [
    { name: 'Docking', fn: () => dock() },
    { name: 'Refueling', fn: () => refuel(fuelNeeded) },
    { name: 'Undocking', fn: () => undock() },
    { name: 'Traveling', fn: () => travel(dest) },
  ]

  for (const step of steps) {
    setProgress(step.name)
    const result = await step.fn()
    if (!result.success) {
      setError(`${step.name} failed: ${result.message}`)
      return
    }
  }
}
```

Free Trader uses Option B because:
- Commands stay simple and testable
- UI can show progress through steps
- Easier to add/modify workflows without API changes

---

## Error Message Design

### Pattern
Error messages should tell users:
1. What failed
2. Why it failed
3. What they can do about it

```typescript
// Bad
"Command failed"

// Good
"Cannot refuel: ship must be docked. Dock at the current station first."

// Better (with action)
"Cannot refuel while undocked." + [Dock Now] button
```

---

## Testing State Machines

### Pattern
When testing features that depend on state:

1. **Enumerate all states**: List every relevant state combination
2. **Test each transition**: Verify behavior at each state
3. **Test invalid transitions**: Verify proper error handling

For dock/travel/refuel:
```
States: { docked: true/false } x { fuel: sufficient/insufficient }
= 4 combinations to test

Test matrix:
| Docked | Fuel | Travel Action | Expected |
|--------|------|---------------|----------|
| Yes | Enough | Click travel | Undock, then travel |
| Yes | Low | Click travel | Show refuel prompt |
| No | Enough | Click travel | Travel directly |
| No | Low | Click travel | Show refuel prompt |

Refuel prompt acceptance:
| Docked | Action | Expected |
|--------|--------|----------|
| Yes | Accept | Refuel, undock, travel |
| No | Accept | Dock, refuel, undock, travel |
```

---

## Summary

| Lesson | Anti-Pattern | Pattern |
|--------|--------------|---------|
| State awareness | React to errors | Check state upfront |
| Failure feedback | Silent return | Always show error |
| Validation | Server round-trip | Client-side check |
| Process boundaries | Assume shared state | Persist or sync explicitly |
| Multi-step ops | Implicit ordering | Explicit orchestration |
| Error messages | "Failed" | What + why + how to fix |
| State testing | Happy path only | Test all state combinations |
