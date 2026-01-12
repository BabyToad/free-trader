# ADR-001: Core Architecture

## Status
Accepted

## Context
We are building Free Trader, a space trading tycoon game set in the Golden Triangle setting. The game needs to be:
- Playable via CLI from day one
- Fully automatable via API (for Claude to play)
- Deterministic for testing and replays
- Expandable to web UI later

We needed to choose an architecture that supports these requirements while enabling rapid development.

## Decision
We will use a **monorepo with pure core** architecture:

### Package Structure
```
packages/
  core/     # Pure TypeScript, zero I/O deps
  cli/      # Terminal interface (Commander.js)
  api/      # REST + MCP server (Phase 2)
  ui/       # Web frontend (Phase 3)
```

### Key Architectural Choices

1. **Pure Core Package**: The `core` package has no runtime dependencies and performs no I/O. All game logic is pure functions operating on state. This enables:
   - Easy testing without mocks
   - Deterministic behavior
   - Portability to any environment

2. **Command Pattern**: All game actions flow through typed Command objects:
   ```typescript
   type Command = { type: 'buy', commodity: string, quantity: number } | ...
   ```
   This provides:
   - Uniform interface for CLI, API, and AI
   - Easy logging/replay
   - Clear action boundaries

3. **Seeded RNG**: All randomness uses Mulberry32 seeded PRNG:
   - Same seed = same game
   - Enables test reproducibility
   - Supports save/load correctly

4. **Tick-Based Simulation**: Time advances in discrete hours:
   - 1 tick = 1 hour
   - 24 ticks = 1 day
   - 168 ticks = 1 week
   This allows precise control over game pace and events.

## Consequences

### Positive
- **Testable**: Pure core enables comprehensive unit testing
- **Deterministic**: Same inputs always produce same outputs
- **Flexible**: Easy to add new frontends (API, web UI)
- **Debuggable**: Can replay exact game sessions

### Negative
- **Initial Overhead**: More structure than minimal MVP
- **State Size**: Full state snapshots can be large
- **Learning Curve**: Developers must understand Command pattern

## Notes
This decision was informed by:
- Boris Cherny's principle: "Give Claude a way to verify its work"
- Need for Claude to play game autonomously via MCP
- TDD requirements from CLAUDE.md
