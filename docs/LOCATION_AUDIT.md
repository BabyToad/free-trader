# Location Audit: Game vs Golden Triangle Lore

This document captures the research findings comparing current game locations against Golden Triangle campaign lore.

## Summary of Issues

| Category | Count |
|----------|-------|
| Inaccurate locations | 4 |
| Missing locations | 7 |
| Structural issues | 2 |
| Faction errors | 2 |

---

## NUSANTARA SYSTEM

### Accurate Locations

| Location | Game | Lore | Status |
|----------|------|------|--------|
| Serambi | TL3, twelve_finger_guilds | 12 Finger Guilds control mining | **Correct** |
| Port Nusantara | TL3, golden_triangle_company, station | GTC headquarters near Suluna | **Correct** |
| Tanjung Station | TL4, fifth_legion, station | 5th Legion naval base | **Correct** |

### Inaccurate Locations

#### Javon
- **Game**: TL3, population 9, dominant_faction: golden_triangle_company
- **Lore**: TL4, 5M population, terraformed ocean world with cloud spires
  - Ashen Knives HQ (former temple spire)
  - Night Speakers advisor to Governor
  - NO Golden Triangle Company dominance mentioned
- **Fix**: Change TL to 4, dominant_faction to `ashen_knives`

#### Lazuna
- **Game**: TL4, dominant_faction: highbeam_multistellar
- **Lore**: TL4 general / TL5 in Core Vaults for spikedrive work
  - Governed by compact: Guild's Core Trust + concessionaires + Commons Deputies
  - Hylix-Ventross, Cobalt Syndicate major players
  - No single dominant faction
- **Fix**: Keep TL4, consider removing dominant faction or keeping highbeam as major player

#### Celeva
- **Game**: TL4, dominant_faction: acolytes_brashkadesh
- **Lore**: Mortuary Cult of Thanatists operate the necropolis
  - Corrupted engrams, death cult, diamond souls
  - NOT Acolytes of Brashkadesh
- **Fix**: Change dominant_faction to `mortuary_cult` or `thanatists`
- **Also**: Need to add mortuary_cult faction to factions.yaml

#### Timara
- **Game**: TL3, no dominant faction
- **Lore**: Advanced tech - possesses Grail/cornucopia device (Precursor nanoforge)
  - Void botanists, genesmiths, transhumans
  - Insular pacifists, self-governing
- **Fix**: Change TL to 4 or 5 (Precursor tech access), keep no dominant faction

### Missing Nusantara Locations

| Location | Type | Description | Dominant Faction | Priority |
|----------|------|-------------|------------------|----------|
| Suluna | Planetoid | Shipbuilding, pirate haven near Port Nusantara | maelstrom_corsairs or cobalt_syndicate | High |
| Min Dan | Planet | Desert, failed terraforming, temples | none | Medium |
| Min Dara | Moon | Forested, Mindaran Clans | mindaran_clans | Medium |
| Palvaya | Planetoid | Water moon, sword saint origin | none | Low |
| Nusantara Gate | Structure | Dormant Precursor jumpgate | none | Low (strategic, no trade) |
| Ashtari Cloud | Gas Giant | Gas harvesting, barons, pirate activity | none (contested) | Medium |

---

## ARCADIA SYSTEM

### Structural Issue
Arcadia is ONE PLANET with four regions, not separate locations:
- Haridasva - City (administrative center, casinos, beaches)
- Qingqiu - Region (mountains, Ming culture)
- Plantagenia - Region (plantations, debt slavery)
- Fireland - Region (wilderness, Sai peoples)

For game purposes, treating regions as separate dockable locations is acceptable, but they should all be on Arcadia.

### Current Locations

| Location | Game | Lore | Status |
|----------|------|------|--------|
| Haridasva | TL3, haridasva_cartel, planet | Cartel HQ, Waterbarons | Mostly correct |
| Plantagenia | TL2, no faction, planet | Agricultural, debt slavery | Correct |
| Fireland | TL2, **maelstrom_corsairs**, moon | **Cobalt Syndicate** operates depot | **Wrong faction** |

### Faction Fix
- Fireland: Change dominant_faction from `maelstrom_corsairs` to `cobalt_syndicate`

### Missing Arcadia Location

| Location | Type | Description | Dominant Faction |
|----------|------|-------------|------------------|
| Qingqiu | Region/City | Mountains, Ming culture, Union Triad presence | union_triad |

---

## ZHOURAO SYSTEM

### Current Locations (Mostly Correct)

| Location | Game | Lore | Status |
|----------|------|------|--------|
| Zushan | TL3, caliphate, planet | Theocratic sultanate, mining | Correct |
| Mianjin | TL3, no faction, planet | Oligarchy republic | Correct |

### Missing Location

| Location | Type | Description | Dominant Faction |
|----------|------|-------------|------------------|
| Yaluo | City-state | Mining confederation, broke from Mianjin | league_of_yaluo |

---

## MAELSTROM - STRUCTURAL ISSUE

### Problem
Game treats Maelstrom as a separate star system. In lore:
- **Maelstrom** is a superstorm in the Ashtari Cloud gas giant
- The pirate base is INSIDE the Nusantara system, hidden in the gas giant

### Current (Wrong)
```yaml
systems:
  - id: maelstrom
    name: Maelstrom
    description: Gas giant with hidden pirate base
locations:
  - id: maelstrom_station
    systemId: maelstrom  # WRONG
  - id: corsair_haven
    systemId: maelstrom  # WRONG
```

### Fix
Move both locations to Nusantara system:
```yaml
  - id: maelstrom_station
    systemId: nusantara
    name: Maelstrom Station
    description: Highbeam Multistellar shipyard in the Ashtari Cloud
  - id: corsair_haven
    systemId: nusantara
    name: Corsair Haven
    description: Hidden pirate base deep in the Ashtari Cloud storm
```

Delete maelstrom system entry (or rename to something else if needed for inter-sector travel).

---

## BHARAT SYSTEM

### Status
Not implemented in game. Lore is minimal:
- High population world
- Major labor source
- Tool manufacturing
- Slave trade

### Recommendation
Add as single location:
```yaml
  - id: bharat
    systemId: bharat
    name: Bharat
    type: planet
    population: 10
    techLevel: 3
    dominantFaction: null
    exports: [slaves, tools]
    imports: [food, electronics, luxuries]
```

---

## FACTION ADDITIONS NEEDED

1. **mortuary_cult** / **thanatists** - For Celeva
2. **mindaran_clans** - For Min Dara (if added)
3. **league_of_yaluo** - For Yaluo city-state

---

## IMPLEMENTATION PRIORITY

### High Priority (Core accuracy)
1. Fix Javon: TL3 -> TL4, faction -> ashen_knives
2. Fix Celeva: faction -> mortuary_cult (add faction)
3. Fix Fireland: faction -> cobalt_syndicate
4. Move Maelstrom locations to Nusantara system

### Medium Priority (Expand content)
5. Add Suluna (pirate shipyard)
6. Add Yaluo (third Zhourao city-state)
7. Fix Timara TL: 3 -> 4

### Low Priority (Complete picture)
8. Add Qingqiu
9. Add Min Dan, Min Dara, Palvaya
10. Add Bharat system
11. Add Ashtari Cloud (gas harvesting)
