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
