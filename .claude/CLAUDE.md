# Free Trader - Development Guidelines

This project is developed primarily by Claude across multiple sessions. These guidelines ensure consistency, quality, and the ability for any session to pick up work effectively.

**Treat this like a 12-person engineering team** - context loss between sessions is like handoffs between engineers. Documentation, tests, and clear interfaces are essential.

---

## Session Start Checklist

Every session MUST begin with:

```bash
cd C:\Users\heink\Documents\free-trader
pnpm build && pnpm test
```

If this fails, fix it before doing anything else.

Then read:
1. This file (CLAUDE.md)
2. Recent git log: `git log --oneline -10`
3. Any ADRs relevant to your task

---

## Core Principles

### 1. Test-Driven Development (TDD)

**Always write tests first.** Tests are specifications, not afterthoughts.

```bash
# Before implementing any feature:
1. Write a failing test that describes the behavior
2. Run `pnpm test` to confirm it fails
3. Implement the minimum code to pass
4. Refactor if needed
5. Commit
```

### 2. Closed Feedback Loops

**"The most important thing to get great results is giving Claude a way to verify its work."** - Boris Cherny (Claude Code creator)

Every change must be immediately verifiable. Never assume code works.

| Change Type | Verification Method |
|-------------|---------------------|
| Core logic | Unit tests + `pnpm test` |
| Commands | Integration tests + manual CLI test |
| Game balance | Simulation run (1000+ ticks) |
| Full system | Smoke test suite |
| Serialization | Snapshot tests |
| CLI changes | Actually play the game and verify |
| API changes | Call the endpoint, check response |

**Verification is not optional.** If you can't verify, don't ship.

### 3. Context Management

**Context loss = engineer handoff.** Treat every piece of knowledge as if it must be passed to someone who knows nothing.

**Rescue context to files:**
- Working on something complex? Write notes to a `.md` file in `docs/`
- Made a design decision? Write an ADR
- Found a bug pattern? Document it here
- If context is getting long, summarize progress in a commit message

**What belongs in files vs. memory:**
- Files: Architecture, decisions, gotchas, invariants
- Memory: Current task state (temporary)

### 4. Smoke Test Before Any Work

At the start of every session, run:

```bash
cd C:\Users\heink\Documents\free-trader
pnpm build && pnpm test
```

If this fails, fix it before doing anything else.

---

## Project Structure

```
free-trader/
├── packages/
│   ├── core/           # Pure simulation (no I/O)
│   │   ├── src/
│   │   │   ├── types.ts           # All type definitions
│   │   │   ├── simulation/game.ts # Main engine
│   │   │   ├── data/loader.ts     # Default game data
│   │   │   ├── utils/random.ts    # Seeded RNG
│   │   │   └── index.ts           # Public API
│   │   └── __tests__/             # Unit tests
│   ├── cli/            # Terminal interface
│   ├── api/            # REST + MCP server (Phase 2)
│   └── ui/             # Web frontend (Phase 3)
├── data/               # YAML game data
├── docs/               # ADRs and design docs
│   └── adr/            # Architecture Decision Records
└── scripts/            # Dev utilities
```

---

## Development Workflow

### Adding a Feature

```bash
# 1. Create test file if it doesn't exist
# 2. Write failing test
# 3. Run tests to confirm failure
pnpm test

# 4. Implement feature
# 5. Run tests to confirm pass
pnpm test

# 6. Run full build
pnpm build

# 7. Manual verification (if applicable)
pnpm cli play

# 8. Commit with descriptive message
git add -A && git commit -m "feat: description"
```

### Fixing a Bug

```bash
# 1. Write a test that reproduces the bug
# 2. Confirm the test fails
# 3. Fix the bug
# 4. Confirm the test passes
# 5. Commit
```

---

## Testing Strategy

### Unit Tests (packages/core/__tests__/)
- Test pure functions in isolation
- Fast, deterministic, no I/O
- Use seeded RNG for reproducibility

### Integration Tests
- Test command sequences
- Verify state transitions
- Use Game class directly

### Simulation Tests
- Run 1000+ game ticks
- Check invariants hold (no negative credits, cargo bounds)
- Verify economic balance

### Snapshot Tests
- Serialize game state
- Compare against known-good snapshots
- Catch unexpected state changes

---

## Game Invariants

These must NEVER be violated. Add assertions for each:

```typescript
// Economic
assert(player.credits >= 0, 'Credits cannot be negative');
assert(ship.cargo.used <= ship.cargo.capacity, 'Cargo overflow');
assert(ship.fuel >= 0, 'Fuel cannot be negative');
assert(ship.hull >= 0, 'Hull cannot be negative');

// Crew
assert(ship.crew.length <= shipClass.crewMax, 'Crew overflow');

// Travel
assert(!ship.travelRoute || ship.locationId === null, 'Cannot have location while traveling');

// Market
assert(price > 0, 'Prices must be positive');
```

---

## Error Handling

Use standardized error codes:

```typescript
// In CommandResult
{ success: false, message: '...', error: 'INSUFFICIENT_FUNDS' }

// Error code format: SCREAMING_SNAKE_CASE
// Categories:
// - INSUFFICIENT_* (funds, fuel, cargo, crew)
// - NO_* (ship, location, route)
// - INVALID_* (command, amount, target)
// - NOT_* (docked, in_transit)
// - ALREADY_* (docked, in_transit)
```

---

## Commits

Follow conventional commits:

```
feat: add new feature
fix: fix bug
test: add or update tests
docs: update documentation
refactor: code restructure without behavior change
chore: tooling, deps, config
```

Always include `Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>`

---

## Architecture Decision Records (ADRs)

When making significant decisions, document them in `docs/adr/`:

```markdown
# ADR-001: Title

## Status
Accepted | Proposed | Deprecated

## Context
Why this decision was needed.

## Decision
What we decided.

## Consequences
Positive and negative impacts.
```

---

## Self-Play & Verification

For testing game balance and finding edge cases, use simulation:

```typescript
// Run 1000 days with random trading
const game = new Game(seed);
game.executeCommand({ type: 'buy_ship', classId: 'shuttle', name: 'Test' });
game.executeCommand({ type: 'hire', role: 'pilot' });

for (let day = 0; day < 1000; day++) {
  // Random valid action
  // Check invariants after each action
}
```

---

## Key Files

| File | Purpose | When to Modify |
|------|---------|----------------|
| `packages/core/src/types.ts` | All type definitions | Adding new features |
| `packages/core/src/simulation/game.ts` | Main game logic | Core mechanics |
| `packages/core/src/data/loader.ts` | Default game data | Balance changes |
| `data/*.yaml` | Game content | Adding content |
| `packages/cli/src/index.ts` | CLI interface | UI/UX changes |

---

## Documentation

| Document | Purpose |
|----------|---------|
| [`PLAYTEST_NOTES.md`](../PLAYTEST_NOTES.md) | Session logs, bugs found, UX issues, game design ideas |
| [`docs/ENGINEERING_LESSONS.md`](../docs/ENGINEERING_LESSONS.md) | Technical patterns from playtesting (state machines, error handling, validation) |
| [`docs/AESTHETIC_VISION.md`](../docs/AESTHETIC_VISION.md) | UI design system (amber-on-dark, brass borders, typography) |
| [`docs/adr/`](../docs/adr/) | Architecture Decision Records |

---

## Common Tasks

### Add a new commodity
1. Add to `data/commodities.yaml`
2. Add to `DEFAULT_COMMODITIES` in `loader.ts`
3. Update relevant location market modifiers
4. Test: buy, sell, check prices at different locations

### Add a new location
1. Add to `data/locations.yaml`
2. Add to `DEFAULT_LOCATIONS` in `loader.ts`
3. Add routes to/from existing locations
4. Update system's location list
5. Test: travel to location, check market

### Add a new command
1. Add type to `Command` union in `types.ts`
2. Add case to `executeCommand()` in `game.ts`
3. Implement `cmd*` method
4. Add CLI parsing in `executeTextCommand()`
5. Write tests
6. Update help text

---

## Phase Status

- [x] Phase 1: Core + CLI (playable game)
- [x] Phase 2: API + MCP (Claude can play via MCP tools)
- [x] Phase 3: Web UI (amber-on-dark aesthetic, PixiJS star map)
- [ ] Phase 4: Content expansion (11 stages planned - see plan file)
- [ ] Phase 5: Polish

**Phase 4 Plan:** See `C:\Users\heink\.claude\plans\virtual-forging-piglet.md` for detailed stages, TDD workflows, and ADR requirements.

---

## Related Projects

This game is based on **The Golden Triangle** campaign in the Exocortex vault:
- Setting lore: `C:\Users\heink\Documents\Exocortex\The Golden Triangle\`
- Faction details: `The Golden Triangle\Factions\`
- Location details: `The Golden Triangle\Locations\`
