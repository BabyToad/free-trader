# Free Trader

A space trading game set in the Golden Triangle sector. Start with a small stake, build a multistellar trading empire.

## Features

- **CLI-first**: Fully playable in terminal, scriptable for automation
- **API-ready**: Designed for Claude to play via MCP tools
- **Golden Triangle Setting**: Rich lore from an ongoing SWN campaign
- **Dynamic Economy**: Supply/demand, multi-currency, faction modifiers
- **Procedural Events**: Random encounters, market fluctuations, sector news

## Quick Start

```bash
# Install dependencies
pnpm install

# Build all packages
pnpm build

# Start a new game
pnpm cli new

# Or play (loads autosave or starts new)
pnpm cli play
```

## CLI Commands

### Information
- `status` - Show current status
- `ship` - Show ship details
- `cargo` - Show cargo hold
- `crew` - Show crew roster
- `market` - Show market prices
- `routes` - Show available travel routes
- `ships` - Show purchasable ships
- `log [n]` - Show recent log entries

### Trading
- `buy <commodity> <quantity>` - Purchase goods
- `sell <commodity> <quantity>` - Sell goods

### Navigation
- `travel <destination>` - Set course for location
- `dock` - Dock at current location
- `undock` - Undock and prepare for travel
- `refuel [amount]` - Refuel ship
- `repair` - Repair ship damage

### Crew
- `hire <role>` - Hire crew member
- `fire <crew_id>` - Dismiss crew member

### Ship
- `buyship <class> [name]` - Purchase a new ship

### Time
- `wait [hours]` - Advance time

### Game
- `save [slot]` - Save game
- `load [slot]` - Load game
- `quit` - Save and exit

## Scripted Play

```bash
# Execute single command
freetrader cmd "buy spices 10"

# Query game state
freetrader query "player.credits"
freetrader query "markets.javon"

# Dump full state
freetrader state
```

## Architecture

```
free-trader/
├── packages/
│   ├── core/    # Game simulation (pure TypeScript)
│   ├── cli/     # Command-line interface
│   ├── api/     # REST/WebSocket/MCP server (planned)
│   └── ui/      # Web frontend (planned)
└── data/        # Game data (YAML)
```

## Development

```bash
# Watch mode for all packages
pnpm dev

# Run tests
pnpm test

# Build for production
pnpm build
```

## License

MIT
