# Free Trader Playtest Notes

Session: 2026-01-15

## Bugs

- [x] **Ship purchase validation error** - Could not reproduce. Likely a misclick during playtest.

## Missing Features

- [x] **Crew hiring UI** - ADDED: Full CrewView with hire buttons for all roles (pilot, engineer, gunner, medic, cargo_master, general) and fire functionality for existing crew. Shows wages and requires docked ship.
- [x] **News not displaying** - FIXED: API works correctly. News is generated weekly (every 168 hours). Added `/games/:id/state/:path` endpoint. UI should display news after time advances.
- [x] **Missions not displaying** - FIXED: Missions are generated and available. Issue was UX - MissionsView defaulted to "Active" tab (empty). Changed default to "Available" tab.
- [x] **Events not displaying** - INVESTIGATED: Events DO fire during travel/docking with proper choices. EventModal appears when there's an event with choices. Issue: events expire in 4-24 hours - if player advances time without checking, they expire silently. **UX improvement needed**: more prominent notification when events require response, or pause game when event fires.

## UX Issues

- [x] **Time controls missing** - DONE (Stage 4.12): Play/pause button and speed controls (1x, 2x, 3x) in header. Space bar toggles pause.
- [ ] **Dock/undock tedious** - Manual dock/undock every trip is annoying once you know a route. Consider auto-dock on arrival, or at least a "dock and refuel" combined action.
- [x] **Travel doesn't advance time** - DONE (Stage 4.12): "Skip to Arrival" button appears in Ship view during travel, fast-forwards to destination.
- [ ] **No route automation** - Would be nice to set up a trade route (buy X at A, sell at B, repeat) and watch it run. Even a simple "repeat last route" would help.
- [x] **No auto-refuel prompt** - DONE (Stage 4.12): When travel fails due to insufficient fuel, shows prompt to refuel and travel in one action.

## Balance Issues

- [ ] **Nothing to spend money on** - Once profitable, credits pile up with no meaningful purchases. Need money sinks:
  - Ship upgrades (cargo expansion, fuel efficiency, speed boosters)
  - Bigger ships (Far Trader costs 12k but then what?)
  - Station/warehouse ownership
  - Crew training/advancement
  - Bribes, faction dues, licenses

- [ ] **Optimal route problem** - Once you find a profitable route, no reason to deviate. Need route disruption:
  - Dynamic prices (supply/demand, NPC traders affecting markets)
  - News events that shift prices temporarily
  - Route hazards that change (pirates, blockades)
  - Time-limited opportunities ("spice shortage in Lazuna - 3 days only!")
  - Missions that pull you to new locations
  - Faction reputation unlocking better prices elsewhere

## Ideas / Suggestions

- **Ship upgrades** as progression (not just new ships)
- **Faction standing** unlocks exclusive trade goods or routes
- **Contracts** - guaranteed profit but locks you into deliveries
- **Market volatility** - prices shift more over time, rewarding adaptation
- **Competition** - NPC traders saturate routes you overuse

## Vision: Progression Path

**Style: Sandbox Empire Builder** - grow from solo trader to multistellar trading company

### Progression Tiers

1. **Solo Trader** (current)
   - Manual routes, single ship, learning the ropes

2. **Established Merchant**
   - Route automation ("run this route until I say stop")
   - Ship upgrades (cargo, speed, fuel efficiency)
   - Crew advancement
   - Faction reputation unlocks

3. **Fleet Owner**
   - Multiple ships
   - Hire captains to run routes
   - Insurance on ships/cargo
   - Ship maintenance facilities

4. **Trading Company**
   - Banking & loans
   - Currency exchange (CGC, Dinar, Yuan, etc.)
   - Warehouse/storage facilities
   - Market access licenses

5. **Trade Baron**
   - Shares in local businesses
   - Production centers
   - Influence over markets
   - Political maneuvering

### Near-term (after news/factions/missions)
- Ship upgrades
- Faction-gated market access
- Basic route automation

### Long-term
- Multi-ship fleet
- Business investments
- Full company management

---

## Session 2: 2026-01-16 - Stage 4.12 Testing

### What We Tested
- Time controls (play/pause, speed 1x/2x/3x, space bar)
- Skip-to-arrival button
- Auto-refuel prompt

### Bugs Found & Fixed

**Refuel prompt dock/undock workflow bug:**
- **Symptom**: Clicking "Refuel & Travel" when docked did nothing; when undocked, the prompt appeared but accepting it did nothing
- **Root cause**: State machine conflict
  - When docked: `travel` command returns `STILL_DOCKED` error (not `INSUFFICIENT_FUEL`), so prompt never triggered
  - When undocked: `refuel` command fails silently because you must be docked to refuel
- **Fix**: Check fuel directly in UI before calling travel, handle full dock→refuel→undock→travel workflow

### Lessons Learned

**1. State machines are sneaky**
The game has implicit state (docked/undocked) that affects which commands are valid. The UI assumed a simple flow (travel → fail → prompt → refuel → travel) but reality was:
- If docked: travel fails with STILL_DOCKED before fuel is checked
- If undocked: refuel fails because you need to be docked

**Takeaway**: When combining operations that depend on state, explicitly handle all state combinations upfront rather than relying on error responses.

**2. Silent failures are evil**
When refuel failed (because undocked), the modal just closed with no feedback. User had no idea what went wrong.

**Takeaway**: Every failure path should have user-visible feedback. Never just `return` from a handler without telling the user what happened.

**3. MCP and HTTP are separate processes**
During testing, the MCP server (run by Claude Code) and HTTP server (started manually) had different in-memory states for the same session. This caused confusion.

**Takeaway**: For consistent testing, either use a single access method (just HTTP or just MCP) or ensure session state is always persisted to disk between operations.

**4. Client-side checks > server round-trips**
Original code: Try to travel → get error → show prompt
Fixed code: Check fuel locally → show prompt if insufficient → then do operations

**Takeaway**: When you have the data client-side (routes include fuel cost, ship state includes current fuel), do the validation locally. Faster UX, clearer code.

---

## Engineering Notes

See `docs/ENGINEERING_LESSONS.md` for technical patterns that emerged from playtesting.

---

## Session Log

- Started new game "Lucky Venture" with 10,000 CGC
- Ship purchase UI failed, used MCP to buy Shuttle
- Hired a pilot

---

## Session 3: 2026-01-16 - Browser Playtest

### Bugs Found

**BUG: Free Merchant purchase fails with wrong error message** - FIXED
- **Steps**: New game → Select Free Merchant (8,000 CGC) → Enter ship name → Click Purchase
- **Expected**: Ship purchased, 2,000 CGC remaining
- **Actual**: Error "Insufficient funds. Need 50000 CGC."
- **Root cause**: UI had hardcoded ship data that didn't match YAML. UI showed "Free Merchant" at 8,000 CGC but backend had it at 50,000 CGC.
- **Fix**: Updated UI to show correct starter ships from ships.yaml: Shuttle (5k), Courier (8k), Worn Free Merchant (12k).

### UX Observations

**Good:**
- Keyboard shortcuts (M, N, S, C) work great for navigation
- Command input with hints is helpful
- Skip to Arrival button is very useful
- Ship view shows cargo with purchase price - helpful for profit tracking
- No buy/sell spread (can sell back at same price) - forgiving for mistakes

**Could Improve:**
- **Trade direction confusion**: Easy to buy high/sell low by accident. Would help to show "profit potential" or highlight good trades. E.g., show "Buy here: 88 | Sell at Suluna: 157 | Profit: +69"
- **QUICK BUY button does nothing** when commodity selected - unclear what it's for
- **"buy hydrocarbons 10" command failed silently** - might be commodity ID mismatch (hydrocarbons vs hydrocarbon?)

### Session Log

- Started new game "Wayward Son"
- Free Merchant purchase failed (bug above), bought Shuttle instead
- Starting: 5,000 CGC, Port Nusantara, Cargo 0/10, Fuel 5/5
- Hired pilot Lakshmi Patel (75 CGC/day)
- Bought 10 Grain @ 45, traveled to Suluna, sold @ 49 = +40 CGC gross
- Daily expenses eating into profits (185 CGC/day when docked)
- Accidentally bought Fuel Cells at Suluna (157) - would lose money selling at Port Nusantara (88)!
- Sold back at same price (no spread) - lesson learned about trade direction

### Session 3 Continued (Claude Code Playtest)

**Profitable Trade Route Found:**
- Port Nusantara → Suluna: Fuel Cells 87-88 CGC → 157 CGC = ~70 CGC profit/unit
- Round trip ~24h, 2 fuel

**Events Encountered:**
1. **Pirate Attack (Maelstrom Raiders)** - Chose "Surrender half cargo" with empty hold = no loss!
2. **Inspection** at Port Nusantara - Submitted to inspection with empty cargo = no issue

**Bugs Fixed:**
- [x] **QUICK BUY/QUICK SELL buttons do nothing** - FIXED: Lifted selectedCommodity state to GameView and passed to both MarketView and GameActions. Quick Buy now buys up to 10 units, Quick Sell sells all in cargo.

**What Works Well:**
- News appears in header ticker (e.g., "Trade Agreement: Union Triad")
- Prices fluctuate slightly over time (Fuel Cells: 88→87)
- Events fire during docking with meaningful choices
- Command input works reliably for all trading operations
- "Undock before traveling" error message is helpful

**Session Log (continued):**
- Discovered profitable route: Fuel Cells (Port Nusantara 88 → Suluna 157)
- First run: Bought 10 @ 88 = 880 CGC, sold @ 157 = 1,570 CGC, profit = 690 CGC
- Pirate event during travel - surrendered empty cargo
- Refueled at Suluna (3 units @ ~137 CGC each = 410 CGC)
- Return trip: Inspection event at Port Nusantara - passed (empty cargo)
- Second run: Bought 10 @ 87 = 870 CGC
- Current state: Day 9, 3,605 CGC, 10 Fuel Cells in cargo, ready for Suluna
